import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, MapPin, Trophy } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getProfile } from '../../services/profileService'
import { listSports } from '../../services/sportsService'
import { listActiveVenues } from '../../services/venuesService'
import { createTournament, deleteTournament, listTournaments, updateTournamentStatus } from '../../services/tournamentsService'
import type { Sport, Tournament, Venue } from '../../types/database'

const statuses: Tournament['status'][] = ['upcoming','registration_open','in_progress','completed','cancelled']

export default function TournamentsPage() {
 const {user}=useAuth()
 const [items,setItems]=useState<Tournament[]>([])
 const [sports,setSports]=useState<Sport[]>([])
 const [venues,setVenues]=useState<Venue[]>([])
 const [role,setRole]=useState<'admin'|'venue_manager'|'player'|null>(null)
 const [show,setShow]=useState(false)
 const [name,setName]=useState('')
 const [sport,setSport]=useState('')
 const [venue,setVenue]=useState('')
 const [season,setSeason]=useState('')
 const [start,setStart]=useState('')
 const [end,setEnd]=useState('')
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const refresh=useCallback(async()=>{
   if(!user)return
   const [tournaments,sportRows,venueRows,profile]=await Promise.all([listTournaments(),listSports(),listActiveVenues(),getProfile(user.id)])
   setItems(tournaments);setSports(sportRows);setVenues(venueRows);setRole(profile.role)
   setSport(v=>v||sportRows[0]?.id||'')
 },[user])
 useEffect(()=>{let active=true;refresh().catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:'Unable to load tournaments')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[refresh])
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!user||!sport)return;setBusy(true);setError('');try{await createTournament({tournament_name:name,sport_id:sport,created_by:user.id,venue_id:venue||null,season_label:season||null,start_date:start,end_date:end});setName('');setSeason('');setVenue('');setStart('');setEnd('');setShow(false);await refresh()}catch(x){setError(x instanceof Error?x.message:'Unable to create tournament')}finally{setBusy(false)}}
 async function changeStatus(t:Tournament){if(!user||t.created_by!==user.id)return;const next=statuses[(statuses.indexOf(t.status)+1)%4];setBusy(true);try{await updateTournamentStatus(t.id,user.id,next);await refresh()}catch(x){setError(x instanceof Error?x.message:'Unable to update status')}finally{setBusy(false)}}
 async function remove(t:Tournament){if(!user||!window.confirm('Delete '+t.tournament_name+'? This cannot be undone.'))return;setBusy(true);setError('');try{await deleteTournament(t.id);await refresh()}catch(x){setError(x instanceof Error?x.message:'Unable to delete tournament. Check your permissions.')}finally{setBusy(false)}}
 return <><section className="page-heading"><div><div className="eyebrow">COMPETE TOGETHER</div><h1>Tournaments</h1><p>Explore competitions, manage registrations and follow the season.</p></div><button className="button-primary" onClick={()=>setShow(v=>!v)}><Trophy size={16}/> Create tournament</button></section>
 {error&&<p className="form-error" role="alert">{error}</p>}
 {show&&<form className="content-card auth-form feature-form" onSubmit={submit}><h2>New tournament</h2><label>Tournament name<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Sport<select required value={sport} onChange={e=>setSport(e.target.value)}><option value="">Select sport</option>{sports.map(s=><option key={s.id} value={s.id}>{s.sport_name}</option>)}</select></label><label>Venue (optional)<select value={venue} onChange={e=>setVenue(e.target.value)}><option value="">No venue</option>{venues.map(v=><option key={v.id} value={v.id}>{v.venue_name}</option>)}</select></label><label>Season label<input value={season} onChange={e=>setSeason(e.target.value)}/></label><div className="form-two-columns"><label>Start date<input type="date" required value={start} onChange={e=>setStart(e.target.value)}/></label><label>End date<input type="date" min={start||undefined} required value={end} onChange={e=>setEnd(e.target.value)}/></label></div><button className="button-primary" disabled={busy||!sports.length}>Create tournament</button></form>}
 {loading?<div className="content-card empty-panel">Loading tournaments…</div>:items.length?<section className="team-grid">{items.map(t=>{const isCreator=t.created_by===user?.id;const canDelete=isCreator||role==='admin';return <article className="content-card team-card" key={t.id}><div className="team-card-icon"><Trophy/></div><div className="team-card-sport">{t.status.replace('_',' ')}</div><h2>{t.tournament_name}</h2><p>{sports.find(s=>s.id===t.sport_id)?.sport_name||'Sport'} · {t.season_label||'Open season'}</p><p><CalendarDays size={13}/> {t.start_date} – {t.end_date}</p>{t.venue_id&&<p><MapPin size={13}/> {venues.find(v=>v.id===t.venue_id)?.venue_name||'Venue'}</p>}{(isCreator||canDelete)&&<div className="venue-actions">{isCreator&&<button className="button-secondary" disabled={busy||t.status==='completed'||t.status==='cancelled'} onClick={()=>void changeStatus(t)}>Advance status</button>}{canDelete&&<button className="button-danger" disabled={busy} onClick={()=>void remove(t)}>Delete</button>}</div>}</article>})}</section>:<div className="content-card empty-panel"><Trophy/><b>No tournaments yet</b><span>Create the first competition for your community.</span></div>}</>
}
