import { supabase } from '../lib/supabase'
import type { Tournament } from '../types/database'

export type CreateTournamentInput = Pick<Tournament, 'sport_id' | 'created_by' | 'tournament_name' | 'start_date' | 'end_date'> & { venue_id?: string | null; season_label?: string | null }

export async function listTournaments(): Promise<Tournament[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('tournaments').select('*').order('start_date')
  if (error) throw error
  return data ?? []
}

export async function createTournament(input: CreateTournamentInput): Promise<Tournament> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('tournaments').insert({ ...input, tournament_name: input.tournament_name.trim(), venue_id: input.venue_id || null, season_label: input.season_label || null }).select('*').single()
  if (error) throw error
  return data
}

export async function updateTournamentStatus(id: string, creatorId: string, status: Tournament['status']): Promise<Tournament> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('tournaments').update({ status }).eq('id', id).eq('created_by', creatorId).select('*').single()
  if (error) throw error
  return data
}

export async function deleteTournament(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  // RLS allows the creator or an authenticated admin to delete this tournament.
  const { error } = await supabase.from('tournaments').delete().eq('id', id)
  if (error) throw error
}
