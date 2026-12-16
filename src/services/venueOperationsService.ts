import { supabase } from '../lib/supabase'
import type { Booking, Court } from '../types/database'

export interface ManagerBooking extends Booking {
  court_name: string
  venue_name: string
  player_name: string
}

export async function listManagerCourts(ownerId: string): Promise<(Court & { venue_name: string })[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: venues, error: venueError } = await supabase.from('venues').select('id, venue_name').eq('owner_id', ownerId)
  if (venueError) throw venueError
  if (!venues?.length) return []
  const names = new Map(venues.map(v => [v.id, v.venue_name]))
  const { data, error } = await supabase.from('courts').select('*').in('venue_id', venues.map(v => v.id)).order('court_name')
  if (error) throw error
  return (data ?? []).map(c => ({ ...c, venue_name: names.get(c.venue_id) ?? 'Venue' }))
}

export async function createManagerCourt(input: {
  venueId: string
  ownerId: string
  sportId: string
  courtName: string
  surfaceType: string
  indoor: boolean
  pricePerHour: number
}): Promise<Court> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: venue, error: venueError } = await supabase.from('venues').select('id').eq('id', input.venueId).eq('owner_id', input.ownerId).eq('status', 'approved').single()
  if (venueError || !venue) throw new Error('Choose one of your approved venues.')
  const { data, error } = await supabase.from('courts').insert({
    venue_id: venue.id,
    sport_id: input.sportId,
    court_name: input.courtName.trim(),
    surface_type: input.surfaceType.trim() || null,
    is_indoor: input.indoor,
    price_per_hour: input.pricePerHour,
    is_active: true,
  }).select('*').single()
  if (error) throw error
  return data
}

export async function setCourtActive(courtId: string, active: boolean): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('courts').update({ is_active: active }).eq('id', courtId)
  if (error) throw error
}

export async function listVenueBookings(ownerId: string): Promise<ManagerBooking[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: venues, error: venueError } = await supabase.from('venues').select('id, venue_name').eq('owner_id', ownerId)
  if (venueError) throw venueError
  if (!venues?.length) return []
  const venueNames = new Map(venues.map(v => [v.id, v.venue_name]))
  const { data: courts, error: courtError } = await supabase.from('courts').select('id, venue_id, court_name').in('venue_id', venues.map(v => v.id))
  if (courtError) throw courtError
  if (!courts?.length) return []
  const courtMap = new Map(courts.map(c => [c.id, { ...c, venue_name: venueNames.get(c.venue_id) ?? 'Venue' }]))
  const { data: bookings, error } = await supabase.from('bookings').select('*').in('court_id', courts.map(c => c.id)).order('starts_at', { ascending: false })
  if (error) throw error
  const playerIds = [...new Set((bookings ?? []).map(b => b.player_id))]
  const { data: players, error: playerError } = playerIds.length
    ? await supabase.from('profiles').select('id, full_name').in('id', playerIds)
    : { data: [], error: null }
  if (playerError) throw playerError
  const playerNames = new Map((players ?? []).map(p => [p.id, p.full_name]))
  return (bookings ?? []).map(b => {
    const court = courtMap.get(b.court_id)
    return { ...b, court_name: court?.court_name ?? 'Court', venue_name: court?.venue_name ?? 'Venue', player_name: playerNames.get(b.player_id) ?? 'Player' }
  })
}

export async function updateVenueBookingStatus(bookingId: string, status: 'confirmed' | 'cancelled' | 'completed'): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('bookings').update({ status }).eq('id', bookingId).eq('status', 'pending')
  if (error) throw error
}
