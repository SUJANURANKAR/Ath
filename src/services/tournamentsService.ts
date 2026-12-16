import { supabase } from '../lib/supabase'
import type { Tournament } from '../types/database'

export type CreateTournamentInput = Pick<Tournament, 'sport_id' | 'created_by' | 'tournament_name' | 'start_date' | 'end_date' | 'venue_id'> & { season_label?: string | null }

export async function listTournaments(): Promise<Tournament[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('tournaments').select('*').order('start_date')
  if (error) throw error
  return data ?? []
}

export async function createTournament(input: CreateTournamentInput): Promise<Tournament> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!input.venue_id) throw new Error('Select a verified venue before creating a tournament.')
  const { data, error } = await supabase.from('tournaments').insert({ ...input, tournament_name: input.tournament_name.trim(), season_label: input.season_label || null, venue_approval_status: 'pending', is_published: false }).select('*').single()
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
  const { error } = await supabase.from('tournaments').delete().eq('id', id)
  if (error) throw error
}

export async function publishTournament(id: string, creatorId: string): Promise<Tournament> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('tournaments').update({ is_published: true }).eq('id', id).eq('created_by', creatorId).eq('venue_approval_status', 'approved').select('*').single()
  if (error) throw error
  return data
}

export async function listVenueTournamentRequests(ownerId: string): Promise<Tournament[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: venues, error: venueError } = await supabase.from('venues').select('id').eq('owner_id', ownerId)
  if (venueError) throw venueError
  const ids = (venues ?? []).map(v => v.id)
  if (!ids.length) return []
  const { data, error } = await supabase.from('tournaments').select('*').in('venue_id', ids).eq('venue_approval_status', 'pending').order('start_date')
  if (error) throw error
  return data ?? []
}

export async function respondToTournamentVenueRequest(id: string, status: 'approved' | 'rejected', note: string): Promise<Tournament> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('tournaments').update({ venue_approval_status: status, venue_response_note: note.trim() || null }).eq('id', id).eq('venue_approval_status', 'pending').select('*').single()
  if (error) throw error
  return data
}
