-- Phase 3 completion: academy lifecycle, coach availability/sessions/reviews, and storage.
-- All user-facing tables use RLS. File buckets are private; access is scoped by object path.

-- Academy owners can review enrollment requests, while players can cancel their own pending requests.
drop policy if exists "Academy owners can review enrollments" on public.academy_enrollments;
create policy "Academy owners can review enrollments"
on public.academy_enrollments for update to authenticated
using (
  exists (select 1 from public.academies a
    where a.id = academy_id and a.owner_id = (select auth.uid()))
)
with check (
  exists (select 1 from public.academies a
    where a.id = academy_id and a.owner_id = (select auth.uid()))
);
drop policy if exists "Players can cancel pending enrollment" on public.academy_enrollments;
create policy "Players can cancel pending enrollment"
on public.academy_enrollments for update to authenticated
using (player_id = (select auth.uid()) and status = 'pending')
with check (player_id = (select auth.uid()) and status = 'cancelled');

create or replace function public.guard_academy_enrollment_update()
returns trigger language plpgsql set search_path = ''
as $$
declare
  actor_admin boolean;
  actor_owner boolean;
begin
  select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin') into actor_admin;
  select exists(select 1 from public.academies a where a.id=old.academy_id and a.owner_id=(select auth.uid())) into actor_owner;
  if actor_admin then return new; end if;
  if new.academy_id is distinct from old.academy_id
    or new.plan_id is distinct from old.plan_id
    or new.player_id is distinct from old.player_id
    or new.player_note is distinct from old.player_note
    or new.created_at is distinct from old.created_at then
    raise exception 'Enrollment details cannot be changed';
  end if;
  if actor_owner then
    if old.status <> 'pending' or new.status not in ('approved','rejected') then
      raise exception 'Academy owners can only approve or reject pending enrollments';
    end if;
    new.reviewed_at := now();
    new.reviewed_by := (select auth.uid());
  elsif old.player_id = (select auth.uid()) then
    if old.status <> 'pending' or new.status <> 'cancelled' then
      raise exception 'Players can only cancel pending enrollments';
    end if;
  else
    raise exception 'Not authorized to update this enrollment';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_academy_enrollment_update on public.academy_enrollments;
create trigger trg_guard_academy_enrollment_update
before update on public.academy_enrollments
for each row execute function public.guard_academy_enrollment_update();

-- Coach availability is published by the coach account.
create table if not exists public.coach_availability (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  timezone text not null default 'Asia/Kolkata',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  unique (coach_id, day_of_week, start_time, end_time)
);
create index if not exists coach_availability_lookup_idx
on public.coach_availability(coach_id, day_of_week) where is_active=true;
alter table public.coach_availability enable row level security;
drop policy if exists "Players view approved coach availability" on public.coach_availability;
create policy "Players view approved coach availability" on public.coach_availability
for select to authenticated using (
  is_active=true and exists(select 1 from public.coaches c
    where c.id=coach_id and c.approval_status='approved' and c.is_active=true)
);
drop policy if exists "Coaches manage own availability" on public.coach_availability;
create policy "Coaches manage own availability" on public.coach_availability
for all to authenticated
using (exists(select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid())))
with check (exists(select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid())));
drop policy if exists "Admins manage coach availability" on public.coach_availability;
create policy "Admins manage coach availability" on public.coach_availability
for all to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

-- A request becomes a scheduled coaching session only after coach acceptance.
create table if not exists public.coaching_sessions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.coaching_requests(id) on delete restrict,
  coach_id uuid not null references public.coaches(id) on delete restrict,
  player_id uuid not null references public.profiles(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text,
  meeting_url text,
  fee numeric(10,2) not null default 0 check (fee >= 0),
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  coach_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists coaching_sessions_player_idx on public.coaching_sessions(player_id, starts_at desc);
create index if not exists coaching_sessions_coach_idx on public.coaching_sessions(coach_id, starts_at desc);
alter table public.coaching_sessions enable row level security;
drop policy if exists "Players view own coaching sessions" on public.coaching_sessions;
create policy "Players view own coaching sessions" on public.coaching_sessions
for select to authenticated using (player_id=(select auth.uid()));
drop policy if exists "Coaches view own coaching sessions" on public.coaching_sessions;
create policy "Coaches view own coaching sessions" on public.coaching_sessions
for select to authenticated using (
 exists(select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid()))
);
drop policy if exists "Admins manage coaching sessions" on public.coaching_sessions;
create policy "Admins manage coaching sessions" on public.coaching_sessions
for all to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));
drop policy if exists "Coaches update own sessions" on public.coaching_sessions;
create policy "Coaches update own sessions" on public.coaching_sessions
for update to authenticated
using (exists(select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid())))
with check (exists(select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid())));

-- Reviews are accepted only for completed coaching sessions, one review per player/session.
create table if not exists public.coach_reviews (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.coaching_sessions(id) on delete restrict,
  coach_id uuid not null references public.coaches(id) on delete restrict,
  player_id uuid not null references public.profiles(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists coach_reviews_coach_idx on public.coach_reviews(coach_id, created_at desc);
alter table public.coach_reviews enable row level security;
drop policy if exists "Players and coaches view coach reviews" on public.coach_reviews;
create policy "Players and coaches view coach reviews" on public.coach_reviews
for select to authenticated using (true);
drop policy if exists "Players review completed sessions" on public.coach_reviews;
create policy "Players review completed sessions" on public.coach_reviews
for insert to authenticated with check (
 player_id=(select auth.uid())
 and exists(select 1 from public.coaching_sessions s
  where s.id=session_id and s.coach_id=coach_id and s.player_id=(select auth.uid()) and s.status='completed')
);
drop policy if exists "Admins manage coach reviews" on public.coach_reviews;
create policy "Admins manage coach reviews" on public.coach_reviews
for all to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

create or replace view public.coach_rating_summary
with (security_invoker=true) as
select coach_id, count(*)::integer as review_count, round(avg(rating)::numeric,2) as average_rating
from public.coach_reviews group by coach_id;

-- Private storage: images and documents are never globally readable by URL.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values
 ('profile-media','profile-media',false,5242880,array['image/jpeg','image/png','image/webp']),
 ('academy-documents','academy-documents',false,10485760,array['application/pdf','image/jpeg','image/png']),
 ('coach-documents','coach-documents',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Users read own profile media" on storage.objects;
create policy "Users read own profile media" on storage.objects
for select to authenticated using (bucket_id='profile-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users upload own profile media" on storage.objects;
create policy "Users upload own profile media" on storage.objects
for insert to authenticated with check (bucket_id='profile-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users update own profile media" on storage.objects;
create policy "Users update own profile media" on storage.objects
for update to authenticated using (bucket_id='profile-media' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='profile-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users delete own profile media" on storage.objects;
create policy "Users delete own profile media" on storage.objects
for delete to authenticated using (bucket_id='profile-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "Academy owners manage academy documents" on storage.objects;
create policy "Academy owners manage academy documents" on storage.objects
for all to authenticated using (
 bucket_id='academy-documents' and exists(select 1 from public.academies a
  where a.id::text=(storage.foldername(name))[1] and a.owner_id=(select auth.uid()))
) with check (
 bucket_id='academy-documents' and exists(select 1 from public.academies a
  where a.id::text=(storage.foldername(name))[1] and a.owner_id=(select auth.uid()))
);
drop policy if exists "Admins manage academy documents" on storage.objects;
create policy "Admins manage academy documents" on storage.objects
for all to authenticated using (bucket_id='academy-documents' and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (bucket_id='academy-documents' and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

drop policy if exists "Coach owners manage coach documents" on storage.objects;
create policy "Coach owners manage coach documents" on storage.objects
for all to authenticated using (
 bucket_id='coach-documents' and exists(select 1 from public.coaches c
  where c.profile_id=(select auth.uid()) and c.id::text=(storage.foldername(name))[1])
) with check (
 bucket_id='coach-documents' and exists(select 1 from public.coaches c
  where c.profile_id=(select auth.uid()) and c.id::text=(storage.foldername(name))[1])
);
drop policy if exists "Admins manage coach documents" on storage.objects;
create policy "Admins manage coach documents" on storage.objects
for all to authenticated using (bucket_id='coach-documents' and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (bucket_id='coach-documents' and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

grant select, insert, update on public.coach_availability to authenticated;
grant select, insert, update on public.coaching_sessions to authenticated;
grant select, insert on public.coach_reviews to authenticated;
grant select on public.coach_rating_summary to authenticated;
