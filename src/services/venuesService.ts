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


export interface VenueDiscoveryItem extends Venue {
  owner_name: string
  owner_phone: string | null
  average_rating: number | null
  review_count: number
}

export async function listVenueDiscovery(): Promise<VenueDiscoveryItem[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: venueRows, error: venueError } = await supabase
    .from('venues').select('*').eq('status', 'approved').order('venue_name')
  if (venueError) throw venueError
  const rows = venueRows ?? []
  if (!rows.length) return []
  const ownerIds = [...new Set(rows.map(v => v.owner_id))]
  const venueIds = rows.map(v => v.id)
  const [{ data: owners, error: ownerError }, { data: reviews, error: reviewError }] = await Promise.all([
    supabase.from('profiles').select('id,full_name,phone').in('id', ownerIds),
    supabase.from('reviews').select('venue_id,rating').in('venue_id', venueIds),
  ])
  if (ownerError) throw ownerError
  if (reviewError) throw reviewError
  const ownerMap = new Map((owners ?? []).map(owner => [owner.id, owner]))
  const reviewMap = new Map<string, number[]>()
  for (const review of reviews ?? []) {
    const current = reviewMap.get(review.venue_id) ?? []
    current.push(Number(review.rating))
    reviewMap.set(review.venue_id, current)
  }
  return rows.map(venue => {
    const scores = reviewMap.get(venue.id) ?? []
    const owner = ownerMap.get(venue.owner_id)
    return {
      ...venue,
      owner_name: owner?.full_name ?? 'Venue manager',
      owner_phone: venue.manager_contact || owner?.phone || null,
      average_rating: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null,
      review_count: scores.length,
    }
  })
}

export async function submitVenueReview(
  playerId: string,
  venueId: string,
  rating: number,
  comment: string,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Choose a rating from 1 to 5 stars.')
  }

  const { error } = await supabase.from('reviews').upsert(
    {
      player_id: playerId,
      venue_id: venueId,
      rating,
      comment: comment.trim() || null,
    },
    { onConflict: 'player_id,venue_id' },
  )
  if (error) throw error
}


export interface VenueReviewItem {
  id: string
  player_id: string
  player_name: string
  rating: number
  comment: string | null
  created_at: string
}

export async function listVenueReviews(venueId: string): Promise<VenueReviewItem[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: reviewRows, error } = await supabase
    .from('reviews')
    .select('id,player_id,rating,comment,created_at')
    .eq('venue_id', venueId)
    .order('created_at', { ascending: false })
  if (error) throw error

  const rows = reviewRows ?? []
  if (!rows.length) return []

  // Profile names are visible to signed-in users; public visitors still see every review.
  const playerIds = [...new Set(rows.map(review => review.player_id))]
  const { data: players } = await supabase
    .from('profiles')
    .select('id,full_name')
    .in('id', playerIds)
  const playerNames = new Map((players ?? []).map(player => [player.id, player.full_name]))

  return rows.map(review => ({
    ...review,
    player_name: playerNames.get(review.player_id) || 'AthletiQ player',
  }))
}

export interface TournamentVenueInfo {
  venue_id: string
  venue_name: string
  manager_name: string
  manager_phone: string | null
  turf_count: number
  courts: Array<{
    id: string
    name: string
    surface: string | null
    indoor: boolean
    price_per_hour: number
    sport_name: string
  }>
}

export async function listTournamentVenueInfo(venueIds: string[]): Promise<TournamentVenueInfo[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const ids = [...new Set(venueIds.filter(Boolean))]
  if (!ids.length) return []

  const { data: venues, error: venueError } = await supabase
    .from('venues')
    .select('id,venue_name,owner_id,manager_contact,turf_count')
    .in('id', ids)
  if (venueError) throw venueError
  const rows = venues ?? []
  if (!rows.length) return []

  const ownerIds = [...new Set(rows.map(v => v.owner_id))]
  const [{ data: owners, error: ownerError }, { data: courts, error: courtError }] = await Promise.all([
    supabase.from('profiles').select('id,full_name,phone').in('id', ownerIds),
    supabase.from('courts').select('id,venue_id,court_name,surface_type,is_indoor,price_per_hour,sport_id,is_active').in('venue_id', ids).eq('is_active', true),
  ])
  if (ownerError) throw ownerError
  if (courtError) throw courtError

  const sportIds = [...new Set((courts ?? []).map(c => c.sport_id))]
  const { data: sports, error: sportError } = sportIds.length
    ? await supabase.from('sports').select('id,sport_name').in('id', sportIds)
    : { data: [], error: null }
  if (sportError) throw sportError

  const ownerMap = new Map((owners ?? []).map(owner => [owner.id, owner]))
  const sportMap = new Map((sports ?? []).map(sport => [sport.id, sport.sport_name]))
  return rows.map(venue => {
    const owner = ownerMap.get(venue.owner_id)
    return {
      venue_id: venue.id,
      venue_name: venue.venue_name,
      manager_name: owner?.full_name || 'Venue manager',
      manager_phone: venue.manager_contact || owner?.phone || null,
      turf_count: venue.turf_count ?? 0,
      courts: (courts ?? []).filter(c => c.venue_id === venue.id).map(c => ({
        id: c.id,
        name: c.court_name,
        surface: c.surface_type,
        indoor: c.is_indoor,
        price_per_hour: Number(c.price_per_hour),
        sport_name: sportMap.get(c.sport_id) || 'Sport',
      })),
    }
  })
}
