-- AthletiQ database schema
-- Source of truth: src/types/database.ts
-- Run this script in the Supabase SQL Editor against a fresh project.
-- The profile email column is mirrored in Profile in src/types/database.ts.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Supporting reference tables
-- ---------------------------------------------------------------------------

create table if not exists public.sports (
  id uuid primary key default gen_random_uuid(),
  sport_name text not null unique,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text unique,
  avatar_url text,
  city text,
  bio text,
  skill_level text not null default 'beginner'
    check (skill_level in ('beginner', 'intermediate', 'advanced', 'professional')),
  role text not null default 'player'
    check (role in ('admin', 'venue_manager', 'player')),
  requested_role text not null default 'player'
    check (requested_role in ('player', 'venue_manager', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  community_name text not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Venues
-- ---------------------------------------------------------------------------

create table if not exists public.venues (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  venue_name text not null,
  description text,
  address text not null,
  city text not null,
  postal_code text,
  status text not null default 'draft'
    check (status in ('draft', 'pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Tournaments
-- ---------------------------------------------------------------------------

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  sport_id uuid not null references public.sports(id) on delete restrict,
  venue_id uuid references public.venues(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  tournament_name text not null,
  season_label text,
  start_date date not null,
  end_date date not null,
  status text not null default 'upcoming'
    check (status in ('upcoming', 'registration_open', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint tournaments_valid_dates check (end_date >= start_date)
);

-- ---------------------------------------------------------------------------
-- Teams and team membership
-- ---------------------------------------------------------------------------

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  community_id uuid references public.communities(id) on delete set null,
  sport_id uuid not null references public.sports(id) on delete restrict,
  tournament_id uuid references public.tournaments(id) on delete set null,
  team_name text not null,
  captain_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'player'
    check (member_role in ('captain', 'player')),
  joined_at timestamptz not null default now(),
  primary key (team_id, player_id)
);

-- ---------------------------------------------------------------------------
-- Matches
-- ---------------------------------------------------------------------------

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  sport_id uuid not null references public.sports(id) on delete restrict,
  venue_id uuid references public.venues(id) on delete set null,
  tournament_id uuid references public.tournaments(id) on delete cascade,
  home_team_id uuid references public.teams(id) on delete set null,
  away_team_id uuid references public.teams(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  match_title text not null,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'ongoing', 'completed', 'cancelled')),
  home_score integer check (home_score is null or home_score >= 0),
  away_score integer check (away_score is null or away_score >= 0),
  created_at timestamptz not null default now(),
  constraint matches_distinct_teams check (
    home_team_id is null or away_team_id is null or home_team_id <> away_team_id
  ),
  constraint matches_scores_paired check (
    (home_score is null and away_score is null)
    or (home_score is not null and away_score is not null)
  )
);

-- ---------------------------------------------------------------------------
-- Community posts
-- ---------------------------------------------------------------------------

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Enforce role-specific venue lifecycle transitions even if a client bypasses the UI.
-- Enforce role-specific venue lifecycle transitions even if a client bypasses the UI.
create or replace function public.enforce_venue_workflow()
returns trigger language plpgsql set search_path = ''
as $$
declare actor_role text;
begin
  if current_user in ('postgres','service_role','supabase_admin') then return new; end if;
  select p.role into actor_role from public.profiles p where p.id = auth.uid();
  if actor_role = 'admin' then
    if tg_op = 'INSERT' then raise exception 'Venue managers create venue listings' using errcode='42501'; end if;
    if new.status not in ('approved','rejected') then raise exception 'Admins may only approve or reject venues' using errcode='42501'; end if;
    if (to_jsonb(new) - 'status' - 'updated_at') is distinct from (to_jsonb(old) - 'status' - 'updated_at') then
      raise exception 'Admins may only change venue approval status' using errcode='42501';
    end if;
    return new;
  elsif actor_role = 'venue_manager' then
    if tg_op = 'INSERT' then
      if new.owner_id is distinct from auth.uid() or new.status not in ('draft','pending') then
        raise exception 'Venue managers may only create their own draft or pending venues' using errcode='42501';
      end if;
    else
      if old.owner_id is distinct from auth.uid() or new.owner_id is distinct from auth.uid() then
        raise exception 'Venue managers may only modify their own venues' using errcode='42501';
      end if;
      if old.status = 'approved' then raise exception 'Approved venues cannot be modified by venue managers' using errcode='42501'; end if;
      if new.status not in ('draft','pending') then raise exception 'Venue managers may only set draft or pending status' using errcode='42501'; end if;
    end if;
    return new;
  end if;
  raise exception 'Only venue managers and administrators may modify venues' using errcode='42501';
end;
$$;
drop trigger if exists trg_enforce_venue_workflow on public.venues;
create trigger trg_enforce_venue_workflow before insert or update on public.venues
for each row execute function public.enforce_venue_workflow();

-- updated_at trigger
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_venues_updated_at on public.venues;
create trigger trg_venues_updated_at
before update on public.venues
for each row execute function public.set_updated_at();

drop trigger if exists trg_community_posts_updated_at on public.community_posts;
create trigger trg_community_posts_updated_at
before update on public.community_posts
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Automatically create a profile for each newly registered Supabase user.
-- SECURITY DEFINER lets the trigger insert a profile without exposing elevated
-- privileges to the browser client. The fixed search_path prevents object
-- shadowing.
-- ---------------------------------------------------------------------------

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
      when new.raw_user_meta_data ->> 'requested_role' in ('venue_manager', 'admin')
        then new.raw_user_meta_data ->> 'requested_role'
      else 'player'
    end
  )
  on conflict (id) do update
    set email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Trusted profile role assignment
-- ---------------------------------------------------------------------------

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $
declare
  caller_is_admin boolean := false;
  trusted_database_context boolean := current_user in ('postgres', 'service_role', 'supabase_admin');
begin
  if trusted_database_context then
    return new;
  end if;

  if auth.uid() is not null then
    select exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    ) into caller_is_admin;
  end if;

  if tg_op = 'INSERT' then
    if new.role <> 'player' and not caller_is_admin then
      raise exception 'Only an existing administrator can assign elevated profile roles'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role and not caller_is_admin then
    raise exception 'Only an existing administrator can change profile roles'
      using errcode = '42501';
  end if;

  return new;
end;
$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
before insert or update of role on public.profiles
for each row execute function public.protect_profile_role();

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
on public.profiles for update to authenticated
using (
  exists (
    select 1 from public.profiles actor
    where actor.id = (select auth.uid()) and actor.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles actor
    where actor.id = (select auth.uid()) and actor.role = 'admin'
  )
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index if not exists idx_venues_city_status on public.venues(city, status);
create index if not exists idx_venues_owner_id on public.venues(owner_id);
create index if not exists idx_teams_sport_id on public.teams(sport_id);
create index if not exists idx_teams_captain_id on public.teams(captain_id);
create index if not exists idx_teams_tournament_id on public.teams(tournament_id);
create index if not exists idx_team_members_player_id on public.team_members(player_id);
create index if not exists idx_tournaments_sport_id on public.tournaments(sport_id);
create index if not exists idx_tournaments_venue_id on public.tournaments(venue_id);
create index if not exists idx_matches_scheduled_at on public.matches(scheduled_at);
create index if not exists idx_matches_tournament_id on public.matches(tournament_id);
create index if not exists idx_community_posts_feed on public.community_posts(community_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.sports enable row level security;
alter table public.communities enable row level security;
alter table public.venues enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.tournaments enable row level security;
alter table public.matches enable row level security;
alter table public.community_posts enable row level security;

-- Profiles: authenticated users can view player profiles; users manage only
-- their own profile. The profile id must always match auth.uid().
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
on public.profiles for select to authenticated using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()));

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Sports are public reference data. No client-side write policies are granted.
drop policy if exists "sports_read_public" on public.sports;
create policy "sports_read_public"
on public.sports for select to anon, authenticated using (true);

-- Communities are readable to authenticated users; only creators manage them.
drop policy if exists "communities_read_authenticated" on public.communities;
create policy "communities_read_authenticated"
on public.communities for select to authenticated using (true);

drop policy if exists "communities_insert_creator" on public.communities;
create policy "communities_insert_creator"
on public.communities for insert to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists "communities_update_creator" on public.communities;
create policy "communities_update_creator"
on public.communities for update to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

drop policy if exists "communities_delete_creator" on public.communities;
create policy "communities_delete_creator"
on public.communities for delete to authenticated
using (created_by = (select auth.uid()));

-- Venues: players see approved listings only; venue managers manage their own;
-- administrators review all venues.
drop policy if exists "venues_read_active_or_owner" on public.venues;
drop policy if exists "venues_insert_owner" on public.venues;
drop policy if exists "venues_update_owner" on public.venues;
drop policy if exists "venues_delete_owner" on public.venues;
drop policy if exists venues_player_read_approved on public.venues;
drop policy if exists venues_manager_read_own on public.venues;
drop policy if exists venues_admin_read_all on public.venues;
drop policy if exists venues_manager_insert_own on public.venues;
drop policy if exists venues_manager_update_own on public.venues;
drop policy if exists venues_manager_delete_own on public.venues;
drop policy if exists venues_admin_update_status on public.venues;

create policy venues_player_read_approved
on public.venues for select to authenticated
using (status = 'approved' and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'player'
));

create policy venues_manager_read_own
on public.venues for select to authenticated
using (owner_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'venue_manager'
));

create policy venues_admin_read_all
on public.venues for select to authenticated
using (exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'
));

create policy venues_manager_insert_own
on public.venues for insert to authenticated
with check (owner_id = (select auth.uid()) and status in ('draft','pending') and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'venue_manager'
));

create policy venues_manager_update_own
on public.venues for update to authenticated
using (owner_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'venue_manager'
))
with check (owner_id = (select auth.uid()) and status in ('draft','pending') and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'venue_manager'
));

create policy venues_manager_delete_own
on public.venues for delete to authenticated
using (owner_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'venue_manager'
));

create policy venues_admin_update_status
on public.venues for update to authenticated
using (exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'
))
with check (status in ('approved','rejected') and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'
));

-- Teams: authenticated users can browse; only the captain creates/updates/deletes.
drop policy if exists "teams_read_authenticated" on public.teams;
create policy "teams_read_authenticated"
on public.teams for select to authenticated using (true);

drop policy if exists "teams_insert_captain" on public.teams;
create policy "teams_insert_captain"
on public.teams for insert to authenticated
with check (captain_id = (select auth.uid()));

drop policy if exists "teams_update_captain" on public.teams;
create policy "teams_update_captain"
on public.teams for update to authenticated
using (captain_id = (select auth.uid()))
with check (captain_id = (select auth.uid()));

drop policy if exists "teams_delete_captain" on public.teams;
create policy "teams_delete_captain"
on public.teams for delete to authenticated
using (captain_id = (select auth.uid()));

-- Team membership: users may join themselves as players, and leave themselves.
drop policy if exists "team_members_read_authenticated" on public.team_members;
create policy "team_members_read_authenticated"
on public.team_members for select to authenticated using (true);

drop policy if exists "team_members_join_self" on public.team_members;
create policy "team_members_join_self"
on public.team_members for insert to authenticated
with check (player_id = (select auth.uid()) and member_role = 'player');

drop policy if exists "team_members_leave_self" on public.team_members;
create policy "team_members_leave_self"
on public.team_members for delete to authenticated
using (player_id = (select auth.uid()));

-- Tournaments: authenticated users can browse; creators manage their tournaments.
drop policy if exists "tournaments_read_authenticated" on public.tournaments;
create policy "tournaments_read_authenticated"
on public.tournaments for select to authenticated using (true);

drop policy if exists "tournaments_insert_creator" on public.tournaments;
create policy "tournaments_insert_creator"
on public.tournaments for insert to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists "tournaments_update_creator" on public.tournaments;
create policy "tournaments_update_creator"
on public.tournaments for update to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

drop policy if exists "tournaments_delete_creator" on public.tournaments;
create policy "tournaments_delete_creator"
on public.tournaments for delete to authenticated
using (created_by = (select auth.uid()));

-- Matches: authenticated users can browse; creators manage fixtures and scores.
drop policy if exists "matches_read_authenticated" on public.matches;
create policy "matches_read_authenticated"
on public.matches for select to authenticated using (true);

drop policy if exists "matches_insert_creator" on public.matches;
create policy "matches_insert_creator"
on public.matches for insert to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists "matches_update_creator" on public.matches;
create policy "matches_update_creator"
on public.matches for update to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

drop policy if exists "matches_delete_creator" on public.matches;
create policy "matches_delete_creator"
on public.matches for delete to authenticated
using (created_by = (select auth.uid()));

-- Community posts: public community posts can be read by authenticated users;
-- only the author may insert, update or delete their own posts.
drop policy if exists "community_posts_read_authenticated" on public.community_posts;
create policy "community_posts_read_authenticated"
on public.community_posts for select to authenticated using (true);

drop policy if exists "community_posts_insert_author" on public.community_posts;
create policy "community_posts_insert_author"
on public.community_posts for insert to authenticated
with check (author_id = (select auth.uid()));

drop policy if exists "community_posts_update_author" on public.community_posts;
create policy "community_posts_update_author"
on public.community_posts for update to authenticated
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));

drop policy if exists "community_posts_delete_author" on public.community_posts;
create policy "community_posts_delete_author"
on public.community_posts for delete to authenticated
using (author_id = (select auth.uid()));

-- Explicit grants complement RLS. Never grant anon/authenticated access to
-- service-role privileges or bypass RLS.
grant select on public.sports to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.communities to authenticated;
grant select, insert, update, delete on public.venues to authenticated;
grant select, insert, update, delete on public.teams to authenticated;
grant select, insert, delete on public.team_members to authenticated;
grant select, insert, update, delete on public.tournaments to authenticated;
grant select, insert, update, delete on public.matches to authenticated;
grant select, insert, update, delete on public.community_posts to authenticated;
