import { supabase } from '../lib/supabase'

export interface AcademyPlan {
  id: string
  academy_id: string
  plan_name: string
  description: string | null
  monthly_fee: number
  duration_months: number
  benefits: string[]
}
export interface AcademyDirectoryItem {
  id: string
  owner_id: string
  academy_name: string
  description: string | null
  address: string
  city: string
  contact_phone: string | null
  email: string | null
  logo_url: string | null
  sports: string[]
  facilities: string[]
  plans: AcademyPlan[]
}

type QueryClient = { from: (table: string) => any }
const db = () => {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase as unknown as QueryClient
}

export async function listAcademies(): Promise<AcademyDirectoryItem[]> {
  const { data, error } = await db().from('academies')
    .select('id,owner_id,academy_name,description,address,city,contact_phone,email,logo_url,sports,facilities,academy_membership_plans(id,academy_id,plan_name,description,monthly_fee,duration_months,benefits,is_active)')
    .eq('approval_status', 'approved')
    .eq('is_active', true)
    .order('academy_name')
  if (error) throw error
  return (data ?? []).map((row: any) => ({
    ...row,
    sports: row.sports ?? [],
    facilities: row.facilities ?? [],
    plans: (row.academy_membership_plans ?? []).filter((plan: AcademyPlan & { is_active?: boolean }) => plan.is_active !== false),
  }))
}

export async function requestAcademyEnrollment(academyId: string, planId: string, playerId: string, playerNote: string): Promise<void> {
  const { error } = await db().from('academy_enrollments').insert({
    academy_id: academyId,
    plan_id: planId,
    player_id: playerId,
    player_note: playerNote.trim() || null,
    status: 'pending',
  })
  if (error) {
    if (error.code === '23505') throw new Error('You already have an enrollment request for this academy.')
    throw error
  }
}
