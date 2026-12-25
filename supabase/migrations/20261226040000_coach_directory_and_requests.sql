-- AthletiQ Phase 2: Coach directory and coaching requests.
-- Coach access is granted only by an administrator; signup metadata only records a request.

alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('admin', 'venue_manager', 'player', 'coach'));

alter table public.profiles
  drop constraint if exists profiles_requested_role_check;
alter table public.profiles
  add constraint profiles_requested_role_check
  check (requested_role in ('player', 'venue_manager', 'admin', 'coach'));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  resolved_name text;
begin
  resolved_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'New Player'
  );

  insert into public.profiles (id, email, full_name, role, requested_role)
  values (
    new.id,
    coalesce(new.email, ''),
    resolved_name,
    'player',
    case
      when new.raw_user_meta_data ->> 'requested_role' in ('venue_manager', 'admin', 'coach')
        then new.raw_user_meta_data ->> 'requested_role'
      else 'player'
    end
  )
  on conflict (id) do update set email = excluded.email;

  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create table if not exists public.coaches (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  bio text,
  sports text[] not null default '{}',
  qualifications text[] not null default '{}',
  experience_years integer not null default 0 check (experience_years between 0 and 60),
  city text not null,
  hourly_rate numeric(10,2) not null default 0 check (hourly_rate >= 0),
  contact_email text,
  contact_phone text,
  approval_status text not null default 'pending' check (approval_status in ('pending','approved','rejected')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coaches_directory_idx
  on public.coaches(city) where approval_status='approved' and is_active=true;
create index if not exists coaches_profile_idx on public.coaches(profile_id);

create table if not exists public.coaching_requests (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches(id) on delete restrict,
  player_id uuid not null references public.profiles(id) on delete restrict,
  requested_date date,
  message text,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  unique (coach_id, player_id, requested_date)
);
create index if not exists coaching_requests_player_idx on public.coaching_requests(player_id, created_at desc);
create index if not exists coaching_requests_coach_idx on public.coaching_requests(coach_id, status);

alter table public.coaches enable row level security;
alter table public.coaching_requests enable row level security;

drop policy if exists "Players view approved coaches" on public.coaches;
drop policy if exists "Coach owners view own profile" on public.coaches;
drop policy if exists "Coach accounts submit profiles" on public.coaches;
drop policy if exists "Coach owners update pending profiles" on public.coaches;
drop policy if exists "Admins manage coach profiles" on public.coaches;
create policy "Authenticated users view approved coaches" on public.coaches
for select to authenticated using (approval_status='approved' and is_active=true);
create policy "Coach owners view own profile" on public.coaches
for select to authenticated using (profile_id=(select auth.uid()));
create policy "Coach accounts submit profiles" on public.coaches
for insert to authenticated with check (
  profile_id=(select auth.uid())
  and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and (p.role='coach' or (p.role='player' and p.requested_role='coach')))
);
create policy "Coach owners update pending profiles" on public.coaches
for update to authenticated
using (profile_id=(select auth.uid()))
with check (profile_id=(select auth.uid()) and approval_status='pending');
create policy "Admins manage coach profiles" on public.coaches
for all to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

drop policy if exists "Players view own coaching requests" on public.coaching_requests;
drop policy if exists "Coaches view requests sent to them" on public.coaching_requests;
drop policy if exists "Players request coaching" on public.coaching_requests;
drop policy if exists "Players cancel own pending requests" on public.coaching_requests;
drop policy if exists "Coaches respond to requests" on public.coaching_requests;
drop policy if exists "Admins manage coaching requests" on public.coaching_requests;
create policy "Players view own coaching requests" on public.coaching_requests
for select to authenticated using (player_id=(select auth.uid()));
create policy "Coaches view requests sent to them" on public.coaching_requests
for select to authenticated using (
  exists (select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid()))
);
create policy "Players request coaching" on public.coaching_requests
for insert to authenticated with check (
  player_id=(select auth.uid()) and status='pending'
  and exists (select 1 from public.coaches c where c.id=coach_id and c.approval_status='approved' and c.is_active=true)
);
create policy "Players and coaches update their requests" on public.coaching_requests
for update to authenticated
using (
  player_id=(select auth.uid())
  or exists (select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid()))
)
with check (
  player_id=(select auth.uid())
  or exists (select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid()))
);
create policy "Admins manage coaching requests" on public.coaching_requests
for all to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

-- Prevent a coach or player from changing request ownership or other protected fields.
create or replace function public.guard_coaching_request_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor_is_admin boolean;
  actor_is_coach boolean;
begin
  select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin')
    into actor_is_admin;
  select exists(select 1 from public.coaches c where c.id=old.coach_id and c.profile_id=(select auth.uid()))
    into actor_is_coach;

  if actor_is_admin then
    return new;
  end if;

  if new.coach_id is distinct from old.coach_id
     or new.player_id is distinct from old.player_id
     or new.requested_date is distinct from old.requested_date
     or new.message is distinct from old.message
     or new.created_at is distinct from old.created_at then
    raise exception 'Coaching request details cannot be changed';
  end if;

  if actor_is_coach then
    if old.status <> 'pending' or new.status not in ('accepted','declined') then
      raise exception 'Coaches can only accept or decline pending requests';
    end if;
  elsif old.player_id = (select auth.uid()) then
    if old.status <> 'pending' or new.status <> 'cancelled' then
      raise exception 'Players can only cancel pending requests';
    end if;
  else
    raise exception 'Not authorized to update this coaching request';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_coaching_request_update on public.coaching_requests;
create trigger trg_guard_coaching_request_update
before update on public.coaching_requests
for each row execute function public.guard_coaching_request_update();

grant select, insert, update on public.coaches to authenticated;
grant select, insert, update on public.coaching_requests to authenticated;
revoke all on public.coaches, public.coaching_requests from anon;
