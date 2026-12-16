import { supabase } from '../lib/supabase'
import type { Team, TeamMember } from '../types/database'

export interface TeamWithSport extends Team {
  sport_name: string
  member_count: number
  is_member: boolean
  pending_request: boolean
  teammates: { id: string; full_name: string; member_role: string; city: string | null; skill_level: string; bio: string | null; avatar_url: string | null }[]
  skill_level: 'beginner' | 'intermediate' | 'advanced' | 'master'
}
export interface CreateTeamInput {
  team_name: string
  sport_id: string
  captain_id: string
  max_members: number
  skill_level: 'beginner' | 'intermediate' | 'advanced' | 'master'
  community_id?: string | null
  tournament_id?: string | null
}
export interface TeamJoinRequest {
  id: string
  team_id: string
  player_id: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  requested_at: string
  player_name: string
}

export async function listTeams(currentUserId?: string): Promise<TeamWithSport[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const [{ data: teams, error }, { data: sports, error: sportsError }, { data: members, error: membersError }, { data: requests, error: requestsError }] = await Promise.all([
    supabase.from('teams').select('*').order('created_at', { ascending: false }),
    supabase.from('sports').select('id, sport_name'),
    supabase.from('team_members').select('team_id, player_id, member_role'),
    currentUserId ? supabase.from('team_join_requests').select('team_id, player_id, status').eq('player_id', currentUserId).eq('status', 'pending') : Promise.resolve({data:[],error:null}),
  ])
  if (error) throw error
  if (sportsError) throw sportsError
  if (membersError) throw membersError
  if (requestsError) throw requestsError
  const sportNames = new Map((sports ?? []).map(s => [s.id, s.sport_name]))
  const memberRows = (members ?? []) as Pick<TeamMember, 'team_id' | 'player_id' | 'member_role'>[]
  return Promise.all((teams ?? []).map(async team => {
    const teamMembers = memberRows.filter(m => m.team_id === team.id)
    const ids = teamMembers.map(m => m.player_id)
    const {data: profiles, error: profilesError} = ids.length
      ? await supabase!.from('profiles').select('id, full_name, city, skill_level, bio, avatar_url').in('id', ids)
      : {data:[],error:null}
    if (profilesError) throw profilesError
    const profileMap = new Map((profiles ?? []).map(p => [p.id,p]))
    return {
      ...team,
      sport_name: sportNames.get(team.sport_id) ?? 'Sport',
      member_count: teamMembers.length,
      is_member: Boolean(currentUserId && teamMembers.some(m => m.player_id === currentUserId)),
      pending_request: Boolean(currentUserId && (requests ?? []).some(r => r.team_id === team.id)),
      teammates: teamMembers.map(m => { const p = profileMap.get(m.player_id); return {id:m.player_id, full_name:p?.full_name ?? 'Player', member_role:m.member_role, city:p?.city ?? null, skill_level:p?.skill_level ?? 'beginner', bio:p?.bio ?? null, avatar_url:p?.avatar_url ?? null} }),
    }
  }))
}

export async function createTeam(input: CreateTeamInput): Promise<Team> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('teams').insert({
    team_name: input.team_name.trim(), sport_id: input.sport_id, captain_id: input.captain_id,
    max_members: input.max_members, skill_level: input.skill_level, community_id: input.community_id ?? null, tournament_id: input.tournament_id ?? null,
  }).select('*').single()
  if (error) throw error
  return data
}

export async function requestToJoinTeam(teamId: string, playerId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const {error} = await supabase.from('team_join_requests').insert({team_id:teamId,player_id:playerId,status:'pending'})
  if (error) throw error
}
export async function listCaptainJoinRequests(teamIds: string[]): Promise<TeamJoinRequest[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!teamIds.length) return []
  const {data,error} = await supabase.from('team_join_requests').select('id,team_id,player_id,status,requested_at').in('team_id',teamIds).eq('status','pending').order('requested_at')
  if (error) throw error
  const ids = [...new Set((data ?? []).map(r=>r.player_id))]
  const {data:profiles,error:profileError} = ids.length ? await supabase.from('profiles').select('id,full_name').in('id',ids) : {data:[],error:null}
  if (profileError) throw profileError
  const names = new Map((profiles ?? []).map(p=>[p.id,p.full_name]))
  return (data ?? []).map(r=>({...r,player_name:names.get(r.player_id) ?? 'Player'}))
}
export async function reviewTeamJoinRequest(requestId: string, approve: boolean): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (approve) {
    const {error} = await supabase.rpc('approve_team_join_request',{p_request_id:requestId})
    if (error) throw error
    return
  }
  const {error} = await supabase.from('team_join_requests').update({status:'rejected',reviewed_at:new Date().toISOString()}).eq('id',requestId).eq('status','pending')
  if (error) throw error
}
export async function leaveTeam(teamId: string, playerId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('team_members').delete().eq('team_id', teamId).eq('player_id', playerId)
  if (error) throw error
}

export async function assignViceCaptain(teamId: string, playerId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('set_team_vice_captain', { p_team_id: teamId, p_player_id: playerId })
  if (error) throw error
}
