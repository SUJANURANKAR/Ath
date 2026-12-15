import { supabase } from '../lib/supabase'
import type { Match } from '../types/database'

export interface MatchWithLabels extends Match { sport_name: string; home_team_name: string; away_team_name: string; venue_name: string | null }
export type ScheduleMatchInput = Pick<Match, 'sport_id' | 'created_by' | 'match_title' | 'scheduled_at'> & { venue_id?: string | null; tournament_id?: string | null; home_team_id?: string | null; away_team_id?: string | null }

export async function listMatches(): Promise<MatchWithLabels[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const [matches, sports, teams, venues] = await Promise.all([
    supabase.from('matches').select('*').order('scheduled_at'),
    supabase.from('sports').select('id, sport_name'),
    supabase.from('teams').select('id, team_name'),
    supabase.from('venues').select('id, venue_name'),
  ])
  for (const result of [matches, sports, teams, venues]) if (result.error) throw result.error
  const sportNames = new Map((sports.data ?? []).map((x) => [x.id, x.sport_name]))
  const teamNames = new Map((teams.data ?? []).map((x) => [x.id, x.team_name]))
  const venueNames = new Map((venues.data ?? []).map((x) => [x.id, x.venue_name]))
  return (matches.data ?? []).map((m) => ({ ...m, sport_name: sportNames.get(m.sport_id) ?? 'Sport', home_team_name: m.home_team_id ? teamNames.get(m.home_team_id) ?? 'Home team' : 'Home team', away_team_name: m.away_team_id ? teamNames.get(m.away_team_id) ?? 'Away team' : 'Away team', venue_name: m.venue_id ? venueNames.get(m.venue_id) ?? null : null }))
}

export async function scheduleMatch(input: ScheduleMatchInput): Promise<Match> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (input.home_team_id && input.home_team_id === input.away_team_id) throw new Error('A team cannot play against itself.')
  const { data, error } = await supabase.from('matches').insert({ ...input, match_title: input.match_title.trim(), venue_id: input.venue_id || null, tournament_id: input.tournament_id || null, home_team_id: input.home_team_id || null, away_team_id: input.away_team_id || null }).select('*').single()
  if (error) throw error
  return data
}

export async function updateMatchResult(id: string, creatorId: string, home_score: number, away_score: number): Promise<Match> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('matches').update({ home_score, away_score, status: 'completed' }).eq('id', id).eq('created_by', creatorId).select('*').single()
  if (error) throw error
  return data
}

export async function updateMatchStatus(id: string, creatorId: string, status: Match['status']): Promise<Match> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('matches').update({ status }).eq('id', id).eq('created_by', creatorId).select('*').single()
  if (error) throw error
  return data
}
