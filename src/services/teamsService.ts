import { supabase } from '../lib/supabase'
import type { Team, TeamMember } from '../types/database'

export interface TeamWithSport extends Team {
  sport_name: string
  member_count: number
  is_member: boolean
}

export interface CreateTeamInput {
  team_name: string
  sport_id: string
  captain_id: string
  community_id?: string | null
  tournament_id?: string | null
}

export async function listTeams(currentUserId?: string): Promise<TeamWithSport[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const [{ data: teams, error }, { data: sports, error: sportsError }, { data: members, error: membersError }] = await Promise.all([
    supabase.from('teams').select('*').order('created_at', { ascending: false }),
    supabase.from('sports').select('id, sport_name'),
    supabase.from('team_members').select('team_id, player_id'),
  ])
  if (error) throw error
  if (sportsError) throw sportsError
  if (membersError) throw membersError

  const sportNames = new Map((sports ?? []).map((sport) => [sport.id, sport.sport_name]))
  const memberRows = (members ?? []) as Pick<TeamMember, 'team_id' | 'player_id'>[]
  return (teams ?? []).map((team) => {
    const teamMembers = memberRows.filter((member) => member.team_id === team.id)
    return {
      ...team,
      sport_name: sportNames.get(team.sport_id) ?? 'Sport',
      member_count: teamMembers.length,
      is_member: Boolean(currentUserId && teamMembers.some((member) => member.player_id === currentUserId)),
    }
  })
}

export async function createTeam(input: CreateTeamInput): Promise<Team> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('teams').insert({
    team_name: input.team_name.trim(),
    sport_id: input.sport_id,
    captain_id: input.captain_id,
    community_id: input.community_id ?? null,
    tournament_id: input.tournament_id ?? null,
  }).select('*').single()
  if (error) throw error
  return data
}

export async function joinTeam(teamId: string, playerId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('team_members').insert({
    team_id: teamId,
    player_id: playerId,
    member_role: 'player',
  })
  if (error) throw error
}

export async function leaveTeam(teamId: string, playerId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('team_members').delete().eq('team_id', teamId).eq('player_id', playerId)
  if (error) throw error
}
