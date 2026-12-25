-- Coach directory and player coaching requests. No payments in Phase 1.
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
create index if not exists coaches_directory_idx on public.coaches(city) where approval_status='approved' and is_active=true;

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

create policy "Players view approved coaches" on public.coaches for select to authenticated
using (approval_status='approved' and is_active=true);
create policy "Coach owners view own profile" on public.coaches for select to authenticated
using (profile_id=(select auth.uid()));
create policy "Coach accounts submit profiles" on public.coaches for insert to authenticated
with check (
 profile_id=(select auth.uid())
 and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='coach')
);
create policy "Coach owners update pending profiles" on public.coaches for update to authenticated
using (profile_id=(select auth.uid()) and approval_status='pending')
with check (profile_id=(select auth.uid()) and approval_status='pending');
create policy "Admins manage coach profiles" on public.coaches for all to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

create policy "Players view own coaching requests" on public.coaching_requests for select to authenticated
using (player_id=(select auth.uid()));
create policy "Coaches view requests sent to them" on public.coaching_requests for select to authenticated
using (exists (select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid())));
create policy "Players request coaching" on public.coaching_requests for insert to authenticated
with check (
 player_id=(select auth.uid())
 and status='pending'
 and exists (select 1 from public.coaches c where c.id=coach_id and c.approval_status='approved' and c.is_active=true)
);
create policy "Players cancel own pending requests" on public.coaching_requests for update to authenticated
using (player_id=(select auth.uid()) and status='pending')
with check (player_id=(select auth.uid()) and status='cancelled');
create policy "Coaches respond to requests" on public.coaching_requests for update to authenticated
using (exists (select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid())))
with check (exists (select 1 from public.coaches c where c.id=coach_id and c.profile_id=(select auth.uid())));
create policy "Admins manage coaching requests" on public.coaching_requests for all to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

grant select, insert, update on public.coaches to authenticated;
grant select, insert, update on public.coaching_requests to authenticated;
