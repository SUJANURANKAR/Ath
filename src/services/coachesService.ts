import { supabase } from '../lib/supabase'

export interface Coach {
  id: string
  profile_id: string
  full_name: string
  bio: string | null
  sports: string[]
  qualifications: string[]
  experience_years: number
  city: string
  hourly_rate: number
  contact_email: string | null
  contact_phone: string | null
  approval_status: 'pending' | 'approved' | 'rejected'
}
export interface CoachingRequest {
  id: string
  coach_id: string
  player_id: string
  requested_date: string | null
  message: string | null
  status: 'pending' | 'accepted' | 'declined' | 'cancelled'
  created_at: string
  coach?: { city: string; sports: string[]; profile: { full_name: string } | null } | null
  player?: { full_name: string } | null
}
type Db = { from: (table: string) => any }
const db = (): Db => {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase as unknown as Db
}

export async function listCoaches(): Promise<Coach[]> {
  const { data, error } = await db().from('coaches')
    .select('id,profile_id,bio,sports,qualifications,experience_years,city,hourly_rate,contact_email,contact_phone,approval_status,profiles!coaches_profile_id_fkey(full_name)')
    .eq('approval_status', 'approved').eq('is_active', true).order('city')
  if (error) throw error
  return (data ?? []).map((row: any) => ({ ...row, full_name: row.profiles?.full_name ?? 'Coach', sports: row.sports ?? [], qualifications: row.qualifications ?? [] }))
}
export async function getMyCoachProfile(profileId: string): Promise<Coach | null> {
  const { data, error } = await db().from('coaches')
    .select('id,profile_id,bio,sports,qualifications,experience_years,city,hourly_rate,contact_email,contact_phone,approval_status')
    .eq('profile_id', profileId).maybeSingle()
  if (error) throw error
  return data
}
export async function saveCoachProfile(profileId: string, changes: Partial<Pick<Coach,'bio'|'sports'|'qualifications'|'experience_years'|'city'|'hourly_rate'|'contact_email'|'contact_phone'>>): Promise<void> {
  const existing = await getMyCoachProfile(profileId)
  const payload = { ...changes, profile_id: profileId, approval_status: 'pending', updated_at: new Date().toISOString() }
  const { error } = existing
    ? await db().from('coaches').update(payload).eq('id', existing.id)
    : await db().from('coaches').insert(payload)
  if (error) throw error
}
export async function createCoachingRequest(coachId: string, playerId: string, requestedDate: string, message: string): Promise<void> {
  const { error } = await db().from('coaching_requests').insert({ coach_id: coachId, player_id: playerId, requested_date: requestedDate || null, message: message.trim() || null })
  if (error) {
    if (error.code === '23505') throw new Error('You already have a request for this coach on that date.')
    throw error
  }
}
export async function listMyCoachingRequests(userId: string, asCoach: boolean): Promise<CoachingRequest[]> {
  const query = db().from('coaching_requests')
    .select('id,coach_id,player_id,requested_date,message,status,created_at,coaches(city,sports,profiles!coaches_profile_id_fkey(full_name)),profiles!coaching_requests_player_id_fkey(full_name)')
    .order('created_at', { ascending: false })
  const { data, error } = await (asCoach ? query : query.eq('player_id', userId))
  if (error) throw error
  return (data ?? []).map((row: any) => ({ ...row, coach: row.coaches ? { ...row.coaches, profile: row.coaches.profiles } : null, player: row.profiles }))
}
export async function updateCoachingRequest(requestId: string, status: 'accepted'|'declined'|'cancelled'): Promise<void> {
  const { error } = await db().from('coaching_requests').update({ status }).eq('id', requestId)
  if (error) throw error
}
