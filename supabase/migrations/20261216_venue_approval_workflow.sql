-- AthletiQ venue approval workflow.
-- Run after 20261215_add_profile_roles.sql. Converts legacy status values safely.
begin;

alter table public.venues drop constraint if exists venues_status_check;
alter table public.venues alter column status drop default;

update public.venues
set status = case
  when status in ('active', 'approved') then 'approved'
  when status in ('under_review', 'pending') then 'pending'
  when status = 'rejected' then 'rejected'
  else 'draft'
end;

alter table public.venues alter column status set default 'draft';
alter table public.venues alter column status set not null;
alter table public.venues
  add constraint venues_status_check
  check (status in ('draft', 'pending', 'approved', 'rejected'));

create or replace function public.enforce_venue_workflow()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor_role text;
begin
  -- Trusted migrations/server-side administration may perform maintenance.
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;

  select p.role into actor_role
  from public.profiles p
  where p.id = auth.uid();

  if actor_role = 'admin' then
    if tg_op = 'INSERT' then
      raise exception 'Venue managers create venue listings; administrators review them'
        using errcode = '42501';
    end if;

    if new.status not in ('approved', 'rejected') then
      raise exception 'Administrators may only approve or reject venues'
        using errcode = '42501';
    end if;

    -- updated_at is excluded because the existing timestamp trigger changes it.
    if (to_jsonb(new) - 'status' - 'updated_at')
       is distinct from
       (to_jsonb(old) - 'status' - 'updated_at') then
      raise exception 'Administrators may only update the venue status'
        using errcode = '42501';
    end if;

    return new;
  elsif actor_role = 'venue_manager' then
    if tg_op = 'INSERT' then
      if new.owner_id is distinct from auth.uid()
         or new.status not in ('draft', 'pending') then
        raise exception 'Venue managers may create only their own draft or pending venues'
          using errcode = '42501';
      end if;
    else
      if old.owner_id is distinct from auth.uid()
         or new.owner_id is distinct from auth.uid() then
        raise exception 'Venue managers may modify only their own venues'
          using errcode = '42501';
      end if;

      if old.status = 'approved' then
        raise exception 'Approved venues cannot be modified by venue managers'
          using errcode = '42501';
      end if;

      if new.status not in ('draft', 'pending') then
        raise exception 'Venue managers may set status only to draft or pending'
          using errcode = '42501';
      end if;
    end if;

    return new;
  end if;

  raise exception 'Only venue managers and administrators may modify venues'
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_enforce_venue_workflow on public.venues;
create trigger trg_enforce_venue_workflow
before insert or update on public.venues
for each row execute function public.enforce_venue_workflow();

alter table public.venues enable row level security;

-- Remove legacy policies that could otherwise grant broader access.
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
using (
  status = 'approved'
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'player'
  )
);

create policy venues_manager_read_own
on public.venues for select to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'venue_manager'
  )
);

create policy venues_admin_read_all
on public.venues for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

create policy venues_manager_insert_own
on public.venues for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and status in ('draft', 'pending')
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'venue_manager'
  )
);

create policy venues_manager_update_own
on public.venues for update to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'venue_manager'
  )
)
with check (
  owner_id = (select auth.uid())
  and status in ('draft', 'pending')
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'venue_manager'
  )
);

create policy venues_manager_delete_own
on public.venues for delete to authenticated
using (
  owner_id = (select auth.uid())
  and status <> 'approved'
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'venue_manager'
  )
);

create policy venues_admin_update_status
on public.venues for update to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
)
with check (
  status in ('approved', 'rejected')
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

revoke all on function public.enforce_venue_workflow() from public, anon, authenticated;

commit;
