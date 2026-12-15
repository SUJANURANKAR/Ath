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
  const [membershipResult, captainResult, upcomingResult, tournamentResult] = await Promise.all([
    supabase.from('team_members').select('team_id', { count: 'exact' }).eq('player_id', userId),
    supabase.from('teams').select('id').eq('captain_id', userId),
    supabase.from('matches').select('*').gte('scheduled_at', now).in('status', ['scheduled', 'ongoing']).order('scheduled_at').limit(5),
    supabase.from('tournaments').select('id', { count: 'exact', head: true }).in('status', ['upcoming', 'registration_open', 'in_progress']),
  ])

  for (const result of [membershipResult, captainResult, upcomingResult, tournamentResult]) {
    if (result.error) throw result.error
  }

  const teamIds = new Set([
    ...(membershipResult.data ?? []).map((membership) => membership.team_id),
    ...(captainResult.data ?? []).map((team) => team.id),
  ])

  let winRate: number | null = null
  if (teamIds.size) {
    const ids = [...teamIds]
    const teamFilter = ids.join(',')
    const { data: completedMatches, error } = await supabase
      .from('matches')
      .select('home_team_id, away_team_id, home_score, away_score')
      .eq('status', 'completed')
      .or(`home_team_id.in.(${teamFilter}),away_team_id.in.(${teamFilter})`)
    if (error) throw error

    const decidedMatches = (completedMatches ?? []).filter(
      (match) => match.home_score !== null && match.away_score !== null,
    )
    if (decidedMatches.length) {
      const wins = decidedMatches.filter((match) => {
        const homeIsMine = match.home_team_id !== null && teamIds.has(match.home_team_id)
        const awayIsMine = match.away_team_id !== null && teamIds.has(match.away_team_id)
        if (homeIsMine === awayIsMine) return false
        return homeIsMine
          ? (match.home_score ?? 0) > (match.away_score ?? 0)
          : (match.away_score ?? 0) > (match.home_score ?? 0)
      }).length
      winRate = Math.round((wins / decidedMatches.length) * 100)
    }
  }

  return {
    teamCount: teamIds.size,
    upcomingMatchCount: upcomingResult.data?.length ?? 0,
    activeTournamentCount: tournamentResult.count ?? 0,
    winRate,
    upcomingMatches: upcomingResult.data ?? [],
  }
}
