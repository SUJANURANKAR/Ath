-- Allow the coach who owns an accepted request to schedule the corresponding session.
drop policy if exists "Coaches schedule accepted requests" on public.coaching_sessions;
create policy "Coaches schedule accepted requests" on public.coaching_sessions
for insert to authenticated with check (
 exists (
  select 1 from public.coaching_requests r
  join public.coaches c on c.id=r.coach_id
  where r.id=request_id and r.coach_id=coaching_sessions.coach_id
    and r.player_id=coaching_sessions.player_id and r.status='accepted'
    and c.profile_id=(select auth.uid()) and c.approval_status='approved' and c.is_active=true
 )
);
