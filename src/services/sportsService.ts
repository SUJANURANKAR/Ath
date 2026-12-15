import { supabase } from '../lib/supabase'
import type { Sport } from '../types/database'

export async function listSports(): Promise<Sport[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('sports').select('*').order('sport_name')
  if (error) throw error
  return data ?? []
}
