import { useEffect, useMemo, useState } from 'react'
import { MapPin, Search, UserRound, Award, CalendarDays, Star } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getCoachRatings, listPublicCoachAvailability, listPublicCoachReviews, createCoachingRequest, listCoaches, type Availability, type PublicCoachReview, type Coach } from '../../services/coachesService'

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function CoachesPage() {
  const { user } = useAuth()
  const [coaches, setCoaches] = useState<Coach[]>([])
  const [ratings,setRatings]=useState<Record<string,{average_rating:number;review_count:number}>>({})
  const [availability,setAvailability]=useState<Record<string,Availability[]>>({})
  const [reviews,setReviews]=useState<Record<string,PublicCoachReview[]>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('')
  const [experience, setExperience] = useState('any')
  const [selected, setSelected] = useState<Coach | null>(null)
  const [date, setDate] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { let active = true; listCoaches().then(rows => { if(active) setCoaches(rows) }).catch(e => { if(active) setError(e instanceof Error ? e.message : 'Unable to load coaches.') }).finally(() => { if(active) setLoading(false) }); return () => { active = false } }, [])
  useEffect(()=>{
    if(!coaches.length)return
    let active=true
    const ids=coaches.map(c=>c.id)
    Promise.all([listPublicCoachAvailability(ids),listPublicCoachReviews(ids)]).then(([slots,publicReviews])=>{
      if(!active)return
      const groupedSlots:Record<string,Availability[]>={}
      slots.forEach(slot=>(groupedSlots[slot.coach_id]??=[]).push(slot))
      const groupedReviews:Record<string,PublicCoachReview[]>={}
      publicReviews.forEach(review=>(groupedReviews[review.coach_id]??=[]).push(review))
      setAvailability(groupedSlots);setReviews(groupedReviews)
    }).catch(e=>{if(active)setError(e instanceof Error?e.message:'Unable to load public coach details.')})
    Promise.all(coaches.map(async coach=>{try{const rating=await getCoachRatings(coach.id);if(active)setRatings(old=>({...old,[coach.id]:rating}))}catch(e){console.error(e)}}))
    return()=>{active=false}
  },[coaches])
  const cities = useMemo(()=>[...new Set(coaches.map(c => c.city))].sort(),[coaches])
  const filtered = coaches.filter(c => (!city || c.city === city) && (experience === 'any' || (experience === '0-2' && c.experience_years <= 2) || (experience === '3-5' && c.experience_years >= 3 && c.experience_years <= 5) || (experience === '6-10' && c.experience_years >= 6 && c.experience_years <= 10) || (experience === '10+' && c.experience_years >= 11)) && (!search || [c.full_name,c.bio ?? '',c.city,...c.sports,...c.qualifications].join(' ').toLowerCase().includes(search.toLowerCase())))
  async function submit() {
    if (!user || !selected) return
    setBusy(true); setError(''); setNotice('')
    try { await createCoachingRequest(selected.id,user.id,date,message); setNotice('Your coaching request has been sent.'); setSelected(null); setDate(''); setMessage('') }
    catch(e) { setError(e instanceof Error ? e.message : 'Unable to send request.') }
    finally { setBusy(false) }
  }
  return <>
    <section className="page-heading"><div><div className="eyebrow">LEARN • TRAIN • LEVEL UP</div><h1>Find a Coach</h1><p>Discover approved coaches, review their feedback and see their weekly availability.</p></div></section>
    <section className="coach-filters content-card"><label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search coach, sport or qualification"/></label><select value={city} onChange={e=>setCity(e.target.value)} aria-label="Filter coaches by city"><option value="">All cities</option>{cities.map(c=><option key={c}>{c}</option>)}</select><select value={experience} onChange={e=>setExperience(e.target.value)} aria-label="Filter coaches by experience"><option value="any">Any experience</option><option value="0-2">0–2 years</option><option value="3-5">3–5 years</option><option value="6-10">6–10 years</option><option value="10+">11+ years</option></select></section>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    {loading ? <div className="content-card empty-panel">Loading coaches…</div> : filtered.length ? <section className="coach-grid">{filtered.map(coach=><article className="content-card coach-card" key={coach.id}>
      <div className="coach-avatar"><UserRound size={25}/></div><h2>{coach.full_name}</h2><p className="coach-city"><MapPin size={14}/>{coach.city}</p><p>{coach.bio || 'Sports coaching and personal training.'}</p>
      <div className="coach-tags">{coach.sports.map(s=><span key={s}>{s}</span>)}</div>
      <div className="coach-meta"><span><Award size={14}/>{coach.experience_years} yrs experience</span><strong>₹{Number(coach.hourly_rate).toLocaleString('en-IN')}/hr</strong></div>
      <p className="coach-rating">★ {ratings[coach.id]?.average_rating?.toFixed(1)??'—'} ({ratings[coach.id]?.review_count??0} reviews)</p>
      <div className="coach-public-details"><h3><CalendarDays size={15}/> Weekly availability</h3>{(availability[coach.id]??[]).length?<ul>{(availability[coach.id]??[]).map(slot=><li key={slot.id}>{dayNames[slot.day_of_week]} · {slot.start_time.slice(0,5)}–{slot.end_time.slice(0,5)}</li>)}</ul>:<p className="muted-note">No public time slots listed.</p>}</div>
      <div className="coach-public-details"><h3><Star size={15}/> Player reviews</h3>{(reviews[coach.id]??[]).length?(reviews[coach.id]??[]).slice(0,2).map(review=><p className="coach-review-preview" key={review.id}><b>{review.profiles?.full_name??'Player'} · ★ {review.rating}/5</b><span>{review.comment||'No written comment.'}</span></p>):<p className="muted-note">No reviews yet.</p>}</div>
      <button className="button-primary" onClick={()=>{setSelected(coach);setError('')}}>Request coaching</button>
    </article>)}</section> : <section className="content-card empty-panel">No approved coaches found. Try another search or city.</section>}
    {selected && <div className="coach-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><section className="coach-modal content-card" role="dialog" aria-modal="true" aria-labelledby="coach-modal-title"><button className="coach-close" onClick={()=>setSelected(null)} aria-label="Close">×</button><div className="eyebrow">COACHING REQUEST</div><h2 id="coach-modal-title">{selected.full_name}</h2><p>{selected.bio}</p><p>{selected.qualifications.join(' • ')}</p><label>Preferred date<input type="date" min={new Date().toISOString().slice(0,10)} value={date} onChange={e=>setDate(e.target.value)}/></label><label>Message (optional)<textarea maxLength={500} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Tell the coach what you want to work on"/></label>{error && <p className="form-error">{error}</p>}<button className="button-primary" disabled={busy || !date} onClick={submit}>{busy?'Sending…':'Send coaching request'}</button></section></div>}
  </>
}
