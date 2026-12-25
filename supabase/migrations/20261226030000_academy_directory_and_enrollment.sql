-- Academy discovery and enrollment (Phase 1)
-- No payment collection is enabled in this phase.

create table if not exists public.academies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  academy_name text not null check (char_length(trim(academy_name)) between 2 and 120),
  description text,
  address text not null,
  city text not null,
  contact_phone text,
  email text,
  logo_url text,
  sports text[] not null default '{}',
  facilities text[] not null default '{}',
  approval_status text not null default 'pending'
    check (approval_status in ('pending','approved','rejected')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists academies_directory_idx
  on public.academies (city, academy_name)
  where approval_status = 'approved' and is_active = true;
create index if not exists academies_owner_idx on public.academies(owner_id);

create table if not exists public.academy_membership_plans (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  plan_name text not null check (char_length(trim(plan_name)) between 2 and 80),
  description text,
  monthly_fee numeric(10,2) not null default 0 check (monthly_fee >= 0),
  duration_months integer not null default 1 check (duration_months between 1 and 24),
  benefits text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (academy_id, plan_name)
);
create index if not exists academy_plans_academy_idx
  on public.academy_membership_plans(academy_id, is_active);

create table if not exists public.academy_enrollments (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete restrict,
  plan_id uuid not null references public.academy_membership_plans(id) on delete restrict,
  player_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','cancelled')),
  player_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  unique (academy_id, player_id)
);
create index if not exists academy_enrollments_owner_idx
  on public.academy_enrollments(academy_id, status);
create index if not exists academy_enrollments_player_idx
  on public.academy_enrollments(player_id, created_at desc);

alter table public.academies enable row level security;
alter table public.academy_membership_plans enable row level security;
alter table public.academy_enrollments enable row level security;

-- Only approved, active academies and their active plans appear in the player directory.
create policy "Players can view approved academies"
  on public.academies for select to authenticated
  using (approval_status = 'approved' and is_active = true);

create policy "Academy owners and admins can view their academies"
  on public.academies for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

create policy "Venue managers can submit academies"
  on public.academies for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('venue_manager','admin'))
  );

create policy "Owners can update pending academies"
  on public.academies for update to authenticated
  using (
    owner_id = (select auth.uid())
    and approval_status = 'pending'
  )
  with check (
    owner_id = (select auth.uid())
    and approval_status = 'pending'
  );

create policy "Admins can manage academies"
  on public.academies for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "Players can view active plans for approved academies"
  on public.academy_membership_plans for select to authenticated
  using (
    is_active = true
    and exists (
      select 1 from public.academies a
      where a.id = academy_id and a.approval_status = 'approved' and a.is_active = true
    )
  );

create policy "Academy owners can manage plans"
  on public.academy_membership_plans for all to authenticated
  using (
    exists (select 1 from public.academies a where a.id = academy_id and a.owner_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.academies a where a.id = academy_id and a.owner_id = (select auth.uid()))
  );

create policy "Admins can manage academy plans"
  on public.academy_membership_plans for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "Players can view own academy enrollments"
  on public.academy_enrollments for select to authenticated
  using (player_id = (select auth.uid()));

create policy "Academy owners can view enrollments"
  on public.academy_enrollments for select to authenticated
  using (
    exists (select 1 from public.academies a where a.id = academy_id and a.owner_id = (select auth.uid()))
  );

create policy "Players can request academy enrollment"
  on public.academy_enrollments for insert to authenticated
  with check (
    player_id = (select auth.uid())
    and status = 'pending'
    and reviewed_at is null
    and reviewed_by is null
    and exists (
      select 1 from public.academies a
      join public.academy_membership_plans mp on mp.academy_id = a.id
      where a.id = academy_id and mp.id = plan_id
        and a.approval_status = 'approved' and a.is_active = true and mp.is_active = true
    )
  );

create policy "Admins can manage academy enrollments"
  on public.academy_enrollments for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

-- Explicit Data API grants: new public tables may not be exposed automatically.
grant select, insert, update on public.academies to authenticated;
grant select, insert, update, delete on public.academy_membership_plans to authenticated;
grant select, insert on public.academy_enrollments to authenticated;
