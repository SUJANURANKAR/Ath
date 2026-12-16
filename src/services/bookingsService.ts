import { supabase } from '../lib/supabase'
import type { Booking, Court } from '../types/database'

export interface BookableCourt extends Court {
  venue_name: string
  venue_city: string
  venue_address: string
}

export interface BookingWithCourt extends Booking {
  court_name: string
  venue_name: string
  venue_city: string
}

export async function listBookableCourts(): Promise<BookableCourt[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const [courtsResult, venuesResult] = await Promise.all([
    supabase.from('courts').select('*').eq('is_active', true).order('court_name'),
    supabase.from('venues').select('id, venue_name, city, address').eq('status', 'approved').order('venue_name'),
  ])
  if (courtsResult.error) throw courtsResult.error
  if (venuesResult.error) throw venuesResult.error
  const venues = new Map((venuesResult.data ?? []).map(v => [v.id, v]))
  return (courtsResult.data ?? []).flatMap(court => {
    const venue = venues.get(court.venue_id)
    return venue ? [{ ...court, venue_name: venue.venue_name, venue_city: venue.city, venue_address: venue.address }] : []
  })
}

export async function listMyBookings(playerId: string): Promise<BookingWithCourt[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('bookings').select('*').eq('player_id', playerId).order('starts_at', { ascending: false })
  if (error) throw error
  const rows = data ?? []
  if (!rows.length) return []
  const courtIds = [...new Set(rows.map(row => row.court_id))]
  const { data: courts, error: courtsError } = await supabase.from('courts').select('id, court_name, venue_id').in('id', courtIds)
  if (courtsError) throw courtsError
  const venueIds = [...new Set((courts ?? []).map(c => c.venue_id))]
  const { data: venues, error: venuesError } = await supabase.from('venues').select('id, venue_name, city').in('id', venueIds)
  if (venuesError) throw venuesError
  const courtMap = new Map((courts ?? []).map(c => [c.id, c]))
  const venueMap = new Map((venues ?? []).map(v => [v.id, v]))
  return rows.map(row => {
    const court = courtMap.get(row.court_id)
    const venue = court ? venueMap.get(court.venue_id) : undefined
    return { ...row, court_name: court?.court_name ?? 'Court', venue_name: venue?.venue_name ?? 'Venue', venue_city: venue?.city ?? '' }
  })
}

export async function listCourtBookings(courtId: string, day: string): Promise<Booking[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const start = new Date(`${day}T00:00:00`)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  const { data, error } = await supabase.rpc('get_court_busy_slots', {
    p_court_id: courtId,
    p_starts_at: start.toISOString(),
    p_ends_at: end.toISOString(),
  })
  if (error) throw error
  return (data ?? []).map((slot, index) => ({
    id: `busy-${index}`,
    court_id: courtId,
    player_id: '',
    starts_at: slot.starts_at,
    ends_at: slot.ends_at,
    status: 'confirmed',
    total_amount: 0,
    created_at: slot.starts_at,
  }))
}

export async function createBooking(input: {
  court: BookableCourt
  playerId: string
  startsAt: string
  endsAt: string
}): Promise<Booking> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const start = new Date(input.startsAt)
  const end = new Date(input.endsAt)
  const durationHours = (end.getTime() - start.getTime()) / 3_600_000
  if (!Number.isFinite(durationHours) || durationHours <= 0) throw new Error('Choose a valid end time after the start time.')
  if (start.getTime() <= Date.now()) throw new Error('Choose a future booking time.')
  const amount = Math.round(durationHours * Number(input.court.price_per_hour) * 100) / 100
  const { data, error } = await supabase.from('bookings').insert({
    court_id: input.court.id,
    player_id: input.playerId,
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    total_amount: amount,
    status: 'pending',
  }).select('*').single()
  if (error) {
    if (error.code === '23P01' || /exclusion|overlap/i.test(error.message)) {
      throw new Error('That court time has just been booked. Please choose another slot.')
    }
    throw error
  }
  return data
}

export async function cancelBooking(bookingId: string, playerId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('bookings').update({ status: 'cancelled' })
    .eq('id', bookingId).eq('player_id', playerId).eq('status', 'pending')
  if (error) throw error
}
