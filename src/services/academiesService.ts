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

export interface AcademyEnrollment {
  id: string; academy_id: string; plan_id: string; status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  player_note: string | null; created_at: string; reviewed_at: string | null;
  academy: { academy_name: string; address: string; city: string; contact_phone: string | null; email: string | null };
  plan: { plan_name: string; description: string | null; monthly_fee: number; duration_months: number; benefits: string[] };
}

export async function listMyAcademyEnrollments(playerId: string): Promise<AcademyEnrollment[]> {
  const { data, error } = await db().from('academy_enrollments')
    .select('id,academy_id,plan_id,status,player_note,created_at,reviewed_at,academies!academy_enrollments_academy_id_fkey(academy_name,address,city,contact_phone,email),academy_membership_plans!academy_enrollments_plan_id_fkey(plan_name,description,monthly_fee,duration_months,benefits)')
    .eq('player_id', playerId).order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map((row: any) => ({ id: row.id, academy_id: row.academy_id, plan_id: row.plan_id, status: row.status, player_note: row.player_note, created_at: row.created_at, reviewed_at: row.reviewed_at, academy: row.academies, plan: row.academy_membership_plans })).filter((row: AcademyEnrollment) => row.academy && row.plan)
}

export async function cancelAcademyEnrollment(enrollmentId: string, playerId: string): Promise<void> {
  const { data, error } = await db().from('academy_enrollments').update({ status: 'cancelled' }).eq('id', enrollmentId).eq('player_id', playerId).eq('status', 'pending').select('id').maybeSingle()
  if (error) throw error
  if (!data) throw new Error('This request is no longer pending and cannot be cancelled.')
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
