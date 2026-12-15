import { supabase } from '../lib/supabase'
import type { Profile } from '../types/database'

export type ProfileUpdate = Pick<Profile, 'full_name' | 'phone' | 'avatar_url' | 'city' | 'bio' | 'skill_level'>

export async function getProfile(userId: string): Promise<Profile> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error) throw error
  return data
}

export async function updateProfile(userId: string, changes: Partial<ProfileUpdate>): Promise<Profile> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('profiles').update(changes).eq('id', userId).select('*').single()
  if (error) throw error
  return data
}
