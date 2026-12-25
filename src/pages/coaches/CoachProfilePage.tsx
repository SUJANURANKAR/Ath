import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../context/AuthContext'
import { getMyCoachProfile, saveCoachProfile } from '../../services/coachesService'

export default function CoachProfilePage({ applyMode = false }: { applyMode?: boolean }) {
  const { user } = useAuth()
  const [city,setCity]=useState('')
  const [bio,setBio]=useState('')
  const [sports,setSports]=useState('')
  const [qualifications,setQualifications]=useState('')
  const [experience,setExperience]=useState('0')
  const [rate,setRate]=useState('0')
  const [email,setEmail]=useState(user?.email ?? '')
  const [phone,setPhone]=useState('')
  const [status,setStatus]=useState('Not submitted')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{ if(!user)return; getMyCoachProfile(user.id).then(p=>{if(!p)return;setCity(p.city);setBio(p.bio??'');setSports(p.sports.join(', '));setQualifications(p.qualifications.join(', '));setExperience(String(p.experience_years));setRate(String(p.hourly_rate));setEmail(p.contact_email??user.email??'');setPhone(p.contact_phone??'');setStatus(p.approval_status)}).catch(e=>setError(e instanceof Error?e.message:'Unable to load profile.')) },[user])
  async function submit(e:FormEvent){e.preventDefault();if(!user)return;setBusy(true);setError('');try{await saveCoachProfile(user.id,{city,bio,sports:sports.split(',').map(x=>x.trim()).filter(Boolean),qualifications:qualifications.split(',').map(x=>x.trim()).filter(Boolean),experience_years:Number(experience),hourly_rate:Number(rate),contact_email:email,contact_phone:phone});setStatus('pending')}catch(e){setError(e instanceof Error?e.message:'Unable to save profile.')}finally{setBusy(false)}}
  return <><section className="page-heading"><div><div className="eyebrow">{applyMode ? 'PLAYER ACCOUNT • COACH APPLICATION' : 'COACH WORKSPACE'}</div><h1>{applyMode ? 'Apply to Become a Coach' : 'Coach Profile'}</h1><p>{applyMode ? 'Submit your coaching experience for administrator approval. Continue using your existing Player login.' : 'Complete your public coaching profile. Changes return for administrator review.'}</p></div></section><form className="content-card coach-profile-form" onSubmit={submit}><label>City<input required value={city} onChange={e=>setCity(e.target.value)}/></label><label>Sports (comma separated)<input required value={sports} onChange={e=>setSports(e.target.value)} placeholder="Football, Badminton"/></label><label>Qualifications (comma separated)<input value={qualifications} onChange={e=>setQualifications(e.target.value)} placeholder="Certified coach, First aid"/></label><label>Years of experience<input type="number" min="0" max="60" required value={experience} onChange={e=>setExperience(e.target.value)}/></label><label>Hourly rate (₹)<input type="number" min="0" step="0.01" required value={rate} onChange={e=>setRate(e.target.value)}/></label><label>Contact email<input type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Contact phone<input value={phone} onChange={e=>setPhone(e.target.value)}/></label><label className="coach-wide">Bio<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength={1200}/></label><p className="coach-wide">{applyMode ? 'Application status: ' : 'Approval status: '}<b>{status}</b></p>{error&&<p className="form-error coach-wide">{error}</p>}<button className="button-primary coach-wide" disabled={busy}>{busy?'Saving…':applyMode?'Submit coach application':'Save profile for review'}</button></form></>
}
