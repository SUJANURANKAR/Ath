import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { listSports } from '../../services/sportsService'
import { listTeams } from '../../services/teamsService'
import { listActiveVenues } from '../../services/venuesService'
import { listTournaments } from '../../services/tournamentsService'
import { listMatches, scheduleMatch, updateMatchResult, type MatchWithLabels } from '../../services/matchesService'
import type { Sport, Team, Tournament, Venue } from '../../types/database'

export default function MatchesPage(){
 const {user}=useAuth()
 const [matches,setMatches]=useState<MatchWithLabels[]>([])
 const [sports,setSports]=useState<Sport[]>([])
 const [teams,setTeams]=useState<Team[]>([])
 const [venues,setVenues]=useState<Venue[]>([])
 const [tournaments,setTournaments]=useState<Tournament[]>([])
 const [show,setShow]=useState(false)
 const [title,setTitle]=useState('')
 const [sport,setSport]=useState('')
 const [home,setHome]=useState('')
 const [away,setAway]=useState('')
 const [venue,setVenue]=useState('')
 const [tournament,setTournament]=useState('')
 const [date,setDate]=useState('')
 const [target,setTarget]=useState<MatchWithLabels|null>(null)
 const [homeScore,setHomeScore]=useState('0')
 const [awayScore,setAwayScore]=useState('0')
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const refresh=useCallback(async()=>{const r=await Promise.all([listMatches(),listSports(),listTeams(user?.id),listActiveVenues(),listTournaments()]);setMatches(r[0]);setSports(r[1]);setTeams(r[2]);setVenues(r[3]);setTournaments(r[4]);setSport(v=>v||r[1][0]?.id||'')},[user])
 useEffect(()=>{let active=true;refresh().catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:'Unable to load matches')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[refresh])
 async function schedule(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!user||!sport)return;setBusy(true);setError('');try{await scheduleMatch({match_title:title,sport_id:sport,created_by:user.id,scheduled_at:new Date(date).toISOString(),home_team_id:home||null,away_team_id:away||null,venue_id:venue||null,tournament_id:tournament||null});setTitle('');setDate('');setShow(false);await refresh()}catch(x){setError(x instanceof Error?x.message:'Unable to schedule fixture')}finally{setBusy(false)}}
 async function saveScore(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!user||!target)return;const h=Number(homeScore),a=Number(awayScore);if(!Number.isInteger(h)||!Number.isInteger(a)||h<0||a<0){setError('Scores must be non-negative whole numbers.');return}setBusy(true);setError('');try{await updateMatchResult(target.id,user.id,h,a);setTarget(null);await refresh()}catch(x){setError(x instanceof Error?x.message:'Unable to save result')}finally{setBusy(false)}}
 return <><section className="page-heading"><div><div className="eyebrow">FIXTURES & RESULTS</div><h1>Matches</h1><p>Schedule fixtures and keep track of scores.</p></div><button className="button-primary" onClick={()=>setShow(v=>!v)}><Plus size={16}/> Schedule match</button></section>
 {error&&<p className="form-error" role="alert">{error}</p>}
 {show&&<form className="content-card auth-form feature-form" onSubmit={schedule}><h2>Schedule a fixture</h2><label>Match title<input required value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Sport<select required value={sport} onChange={e=>setSport(e.target.value)}><option value="">Select sport</option>{sports.map(s=><option key={s.id} value={s.id}>{s.sport_name}</option>)}</select></label><div className="form-two-columns"><label>Home team<select value={home} onChange={e=>setHome(e.target.value)}><option value="">Select home team</option>{teams.filter(t=>t.sport_id===sport).map(t=><option key={t.id} value={t.id}>{t.team_name}</option>)}</select></label><label>Away team<select value={away} onChange={e=>setAway(e.target.value)}><option value="">Select away team</option>{teams.filter(t=>t.sport_id===sport&&t.id!==home).map(t=><option key={t.id} value={t.id}>{t.team_name}</option>)}</select></label></div><label>Venue<select value={venue} onChange={e=>setVenue(e.target.value)}><option value="">No venue</option>{venues.map(v=><option key={v.id} value={v.id}>{v.venue_name}</option>)}</select></label><label>Tournament<select value={tournament} onChange={e=>setTournament(e.target.value)}><option value="">Friendly match</option>{tournaments.filter(t=>t.sport_id===sport).map(t=><option key={t.id} value={t.id}>{t.tournament_name}</option>)}</select></label><label>Date and time<input type="datetime-local" required value={date} onChange={e=>setDate(e.target.value)}/></label><button className="button-primary" disabled={busy||!sports.length}>{busy?'Scheduling…':'Create fixture'}</button></form>}
 {target&&<form className="content-card auth-form feature-form" onSubmit={saveScore}><h2>Record result — {target.match_title}</h2><div className="form-two-columns"><label>{target.home_team_name} score<input type="number" min="0" step="1" required value={homeScore} onChange={e=>setHomeScore(e.target.value)}/></label><label>{target.away_team_name} score<input type="number" min="0" step="1" required value={awayScore} onChange={e=>setAwayScore(e.target.value)}/></label></div><div className="venue-actions"><button className="button-primary" disabled={busy}>Save result</button><button type="button" className="button-secondary" onClick={()=>setTarget(null)}>Cancel</button></div></form>}
 {loading?<div className="content-card empty-panel">Loading fixtures…</div>:matches.length?<section className="fixture-list">{matches.map(m=><article className="content-card fixture-card" key={m.id}><div className="fixture-topline"><span className="team-card-sport">{m.sport_name}</span><span className="status-tag">{m.status}</span></div><h2>{m.match_title}</h2><div className="fixture-versus"><b>{m.home_team_name}</b><strong>{m.home_score??'—'} : {m.away_score??'—'}</strong><b>{m.away_team_name}</b></div><p><CalendarDays size={13}/> {new Date(m.scheduled_at).toLocaleString()}{m.venue_name?' · '+m.venue_name:''}</p>{m.created_by===user?.id&&m.status!=='cancelled'&&<button className="button-secondary" onClick={()=>{setTarget(m);setHomeScore(String(m.home_score??0));setAwayScore(String(m.away_score??0))}}>Record score</button>}</article>)}</section>:<div className="content-card empty-panel"><CalendarDays/><b>No fixtures yet</b><span>Schedule a match to get started.</span></div>}</>
}
