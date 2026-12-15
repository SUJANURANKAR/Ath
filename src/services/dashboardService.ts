import { supabase } from '../lib/supabase'
import type { Match } from '../types/database'

export interface DashboardSummary {
  teamCount: number
  upcomingMatchCount: number
  activeTournamentCount: number
  winRate: number | null
  upcomingMatches: Match[]
}

export async function getDashboardSummary(userId: string): Promise<DashboardSummary> {
  if (!supabase) throw new Error('Supabase is not configured.')

  const now = new Date().toISOString()
  const [membershipResult, captainResult, upcomingResult, tournamentResult, completedResult] = await Promise.all([
    supabase.from('team_members').select('team_id', { count: 'exact', head: true }).eq('player_id', userId),
    supabase.from('teams').select('id', { count: 'exact', head: true }).eq('captain_id', userId),
    supabase.from('matches').select('*').gte('scheduled_at', now).in('status', ['scheduled', 'ongoing']).order('scheduled_at').limit(5),
    supabase.from('tournaments').select('id', { count: 'exact', head: true }).in('status', ['upcoming', 'registration_open', 'in_progress']),
    supabase.from('matches').select('home_team_id, away_team_id, home_score, away_score').eq('status', 'completed').or(`created_by.eq.${userId}`),
  ])

  for (const result of [membershipResult, captainResult, upcomingResult, tournamentResult, completedResult]) {
    if (result.error) throw result.error
  }

  const teamCount = (membershipResult.count ?? 0) + (captainResult.count ?? 0)
  const completedMatches = completedResult.data ?? []
  const wins = completedMatches.filter((match) => {
    const playerTeamIds = new Set<string>()
    return match.home_score !== null && match.away_score !== null
      && (match.home_score > match.away_score || match.away_score > match.home_score)
      && (playerTeamIds.has(match.home_team_id ?? '') || playerTeamIds.has(match.away_team_id ?? ''))
  }).length

  return {
    teamCount,
    upcomingMatchCount: upcomingResult.data?.length ?? 0,
    activeTournamentCount: tournamentResult.count ?? 0,
    winRate: completedMatches.length ? Math.round((wins / completedMatches.length) * 100) : null,
    upcomingMatches: upcomingResult.data ?? [],
  }
}
