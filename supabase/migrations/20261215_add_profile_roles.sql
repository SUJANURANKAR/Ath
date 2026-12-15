-- AthletiQ profile roles and trusted role assignment.
-- Safe to run once on the existing schema. New public signups are always players.

alter table public.profiles
  add column if not exists role text not null default 'player';

alter table public.profiles
  add column if not exists requested_role text not null default 'player';

alter table public.profiles
  drop constraint if exists profiles_requested_role_check;

alter table public.profiles
  add constraint profiles_requested_role_check
  check (requested_role in ('player', 'venue_manager', 'admin'));

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('admin', 'venue_manager', 'player'));

-- Enforce role assignment at the database boundary. Client signup metadata is
-- never consulted. Only an existing admin or a privileged SQL/service context
-- can assign an elevated role.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  caller_is_admin boolean := false;
  trusted_database_context boolean := current_user in ('postgres', 'service_role', 'supabase_admin');
begin
  if trusted_database_context then
    return new;
  end if;

  if auth.uid() is not null then
    select exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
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
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
before insert or update of role on public.profiles
for each row execute function public.protect_profile_role();

-- Existing users may edit their own profile; admins may manage all profiles.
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

-- Recreate the signup trigger function so role is explicitly player and
-- raw_user_meta_data.role is ignored, regardless of client input.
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

-- Function execution is only needed by the trigger; do not expose it as an API.
revoke all on function public.protect_profile_role() from public, anon, authenticated;
