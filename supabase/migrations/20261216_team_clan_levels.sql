-- Team Finder: team competitive tiers and captain-controlled vice-captain assignment.
begin;

alter table public.teams
  add column if not exists skill_level text not null default 'beginner';

alter table public.teams
  drop constraint if exists teams_skill_level_check;

alter table public.teams
  add constraint teams_skill_level_check
  check (skill_level in ('beginner', 'intermediate', 'advanced', 'master'));

create or replace function public.set_team_vice_captain(p_team_id uuid, p_player_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_player_id = auth.uid() then
    raise exception 'The captain is already the team leader';
  end if;

  if not exists (
    select 1 from public.teams
    where id = p_team_id and captain_id = auth.uid()
  ) then
    raise exception 'Only the team captain can assign a vice captain';
  end if;

  if not exists (
    select 1 from public.team_members
    where team_id = p_team_id and player_id = p_player_id
  ) then
    raise exception 'The selected player is not a member of this team';
  end if;

  update public.team_members
  set member_role = 'player'
  where team_id = p_team_id and member_role = 'vice_captain';

  update public.team_members
  set member_role = 'vice_captain'
  where team_id = p_team_id and player_id = p_player_id;
end;
$$;

revoke all on function public.set_team_vice_captain(uuid, uuid) from public, anon;
grant execute on function public.set_team_vice_captain(uuid, uuid) to authenticated;

commit;
