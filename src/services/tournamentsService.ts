import { supabase } from '../lib/supabase'
import type { Tournament } from '../types/database'
export type CreateTournamentInput = Pick<Tournament, 'sport_id'|'created_by'|'tournament_name'|'start_date'|'end_date'|'venue_id'> & {season_label?:string|null}
async function run(name:string,args:Record<string,unknown>):Promise<Tournament>{if(!supabase)throw new Error('Supabase is not configured.');const {data,error}=await supabase.rpc(name as never,args as never);if(error)throw error;return data as Tournament}
export async function listTournaments():Promise<Tournament[]>{if(!supabase)throw new Error('Supabase is not configured.');const {data,error}=await supabase.from('tournaments').select('*').order('start_date');if(error)throw error;return data??[]}
export async function createTournament(input:CreateTournamentInput):Promise<Tournament>{if(!supabase)throw new Error('Supabase is not configured.');if(!input.venue_id)throw new Error('Select a verified venue.');const {data,error}=await supabase.from('tournaments').insert({...input,tournament_name:input.tournament_name.trim(),season_label:input.season_label||null,venue_approval_status:'pending',is_published:false,quotation_status:'pending',payment_status:'unpaid'}).select('*').single();if(error)throw error;return data}
export async function updateTournamentStatus(id:string,creatorId:string,status:Tournament['status']):Promise<Tournament>{if(!supabase)throw new Error('Supabase is not configured.');const {data,error}=await supabase.from('tournaments').update({status}).eq('id',id).eq('created_by',creatorId).select('*').single();if(error)throw error;return data}
export async function deleteTournament(id:string):Promise<void>{if(!supabase)throw new Error('Supabase is not configured.');const {error}=await supabase.from('tournaments').delete().eq('id',id);if(error)throw error}
export const sendTournamentQuotation=(id:string,amount:number,extra:number,note:string)=>run('send_tournament_quotation',{p_tournament_id:id,p_quoted_amount:amount,p_additional_charges:extra,p_note:note})
export const respondToQuotation=(id:string,accept:boolean)=>run('respond_tournament_quotation',{p_tournament_id:id,p_accept:accept})
export const submitPaymentConfirmation=(id:string,reference:string,note:string)=>run('submit_tournament_payment_confirmation',{p_tournament_id:id,p_reference:reference,p_note:note})
export const verifyTournamentPayment=(id:string,received:boolean,note:string)=>run('verify_tournament_payment',{p_tournament_id:id,p_received:received,p_note:note})
export const publishPaidTournament=(id:string)=>run('publish_paid_tournament',{p_tournament_id:id})
export async function listVenueTournamentRequests(ownerId:string):Promise<Tournament[]>{if(!supabase)throw new Error('Supabase is not configured.');const {data:venues,error:ve}=await supabase.from('venues').select('id').eq('owner_id',ownerId);if(ve)throw ve;const ids=(venues??[]).map(v=>v.id);if(!ids.length)return[];const {data,error}=await supabase.from('tournaments').select('*').in('venue_id',ids).in('quotation_status',['pending','sent','accepted']).order('start_date');if(error)throw error;return data??[]}

export interface TournamentTeamRegistration {
 registration_id:string;tournament_id:string;team_id:string;registration_status:string;
 tournament_name:string;team_name:string;start_date:string;min_players_per_team:number;
 consent_player_id:string|null;player_name:string|null;agreed:boolean|null;responded_at:string|null;is_team_captain:boolean
}
export async function listMyTournamentRegistrations():Promise<TournamentTeamRegistration[]>{
 if(!supabase)throw new Error('Supabase is not configured.')
 const {data,error}=await supabase.rpc('list_my_tournament_team_registrations')
 if(error)throw error
 return (data??[]) as TournamentTeamRegistration[]
}
export async function requestTournamentTeamRegistration(tournamentId:string,teamId:string):Promise<string>{
 if(!supabase)throw new Error('Supabase is not configured.')
 const {data,error}=await supabase.rpc('request_tournament_team_registration',{p_tournament_id:tournamentId,p_team_id:teamId})
 if(error)throw error
 return data as string
}
export async function respondTournamentTeamConsent(registrationId:string,agreed:boolean):Promise<string>{
 if(!supabase)throw new Error('Supabase is not configured.')
 const {data,error}=await supabase.rpc('respond_tournament_team_consent',{p_registration_id:registrationId,p_agreed:agreed})
 if(error)throw error
 return data as string
}
