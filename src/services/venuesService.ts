import { supabase } from '../lib/supabase'
import type { Venue } from '../types/database'

export type CreateVenueInput = Pick<Venue, 'venue_name' | 'description' | 'address' | 'city' | 'postal_code'>

export async function listApprovedVenues(): Promise<Venue[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('venues').select('*').eq('status', 'approved').order('venue_name')
  if (error) throw error
  return data ?? []
}

// Backward-compatible name used by the Matches and Tournaments pages.
// This still returns approved venues only; there is no legacy 'active' status.
export const listActiveVenues = listApprovedVenues

export async function listOwnedVenues(ownerId: string): Promise<Venue[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('venues').select('*').eq('owner_id', ownerId).order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createVenue(ownerId: string, input: CreateVenueInput): Promise<Venue> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('venues').insert({
    ...input,
    venue_name: input.venue_name.trim(),
    owner_id: ownerId,
    status: 'draft',
  }).select('*').single()
  if (error) throw error
  return data
}

export async function updateOwnedVenue(venueId: string, ownerId: string, changes: Partial<CreateVenueInput> & { status?: Venue['status'] }): Promise<Venue> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('venues').update(changes).eq('id', venueId).eq('owner_id', ownerId).select('*').single()
  if (error) throw error
  return data
}

export async function deleteOwnedVenue(venueId: string, ownerId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('venues').delete().eq('id', venueId).eq('owner_id', ownerId)
  if (error) throw error
}
