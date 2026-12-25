import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { listMyCoachingRequests, updateCoachingRequest, type CoachingRequest } from '../../services/coachesService'

export default function CoachingRequestsPage({asCoach=false}:{asCoach?:boolean}) {
 const {user}=useAuth(); const [rows,setRows]=useState<CoachingRequest[]>([]); const [error,setError]=useState(''); const [busy,setBusy]=useState('')
 async function load(){if(!user)return;try{setRows(await listMyCoachingRequests(user.id,asCoach))}catch(e){setError(e instanceof Error?e.message:'Unable to load requests.')}}
 useEffect(()=>{void load()},[user,asCoach])
 async function change(id:string,status:'accepted'|'declined'|'cancelled'){setBusy(id);setError('');try{await updateCoachingRequest(id,status);await load()}catch(e){setError(e instanceof Error?e.message:'Unable to update request.')}finally{setBusy('')}}
 return <><section className="page-heading"><div><div className="eyebrow">COACH WORKSPACE</div><h1>{asCoach?'Incoming coaching requests':'My coaching requests'}</h1><p>{asCoach?'Review player requests and respond to training enquiries.':'Track requests you have sent to coaches.'}</p></div></section>{error&&<p className="form-error">{error}</p>}<section className="coach-request-list">{rows.length?rows.map(r=><article className="content-card coach-request-card" key={r.id}><div><h2>{asCoach?(r.player?.full_name??'Player'):(r.coach?.profile?.full_name??'Coach')}</h2><p>{r.requested_date??'Date to be arranged'} · {r.message||'No message provided'}</p><span className={'coach-request-status status-'+r.status}>{r.status}</span></div><div className="coach-request-actions">{asCoach&&r.status==='pending'?<><button disabled={busy===r.id} onClick={()=>void change(r.id,'accepted')}>Accept</button><button disabled={busy===r.id} onClick={()=>void change(r.id,'declined')}>Decline</button></>:!asCoach&&r.status==='pending'?<button disabled={busy===r.id} onClick={()=>void change(r.id,'cancelled')}>Cancel</button>:null}</div></article>):<div className="content-card empty-panel">No coaching requests yet.</div>}</section></>
}
