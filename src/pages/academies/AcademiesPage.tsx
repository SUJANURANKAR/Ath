import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, MapPin, Search, ShieldCheck, Users, Dumbbell, Phone, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { listAcademies, requestAcademyEnrollment, type AcademyDirectoryItem } from '../../services/academiesService'

export default function AcademiesPage() {
  const { user } = useAuth()
  const [academies, setAcademies] = useState<AcademyDirectoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('')
  const [selected, setSelected] = useState<AcademyDirectoryItem | null>(null)
  const [planId, setPlanId] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    listAcademies()
      .then(rows => { if (active) setAcademies(rows) })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load academies.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const cities = useMemo(() => [...new Set(academies.map(a => a.city).filter(Boolean))].sort(), [academies])
  const filtered = useMemo(() => academies.filter(a => {
    const term = search.trim().toLowerCase()
    const matchesTerm = !term || a.academy_name.toLowerCase().includes(term) || a.sports.some(s => s.toLowerCase().includes(term)) || (a.description ?? '').toLowerCase().includes(term)
    return matchesTerm && (!city || a.city === city)
  }), [academies, search, city])

  async function handleRequest() {
    if (!user || !selected || !planId) return
    setError(''); setSuccess(''); setSubmitting(true)
    try {
      await requestAcademyEnrollment(selected.id, planId, user.id, note)
      setSuccess('Your enrollment request has been sent to the academy.')
      setPlanId(''); setNote('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit your request.')
    } finally { setSubmitting(false) }
  }

  return <>
    <section className="page-heading">
      <div><div className="eyebrow">TRAIN • IMPROVE • COMPETE</div><h1>Discover Academies</h1><p>Find sports academies, compare membership plans and request to join.</p></div>
      <Link className="button-secondary" to="/"> <ArrowLeft size={15}/> Dashboard</Link>
    </section>
    <section className="academy-filters content-card">
      <label className="academy-search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search academy, sport or program..." /></label>
      <select aria-label="Filter by city" value={city} onChange={e => setCity(e.target.value)}><option value="">All cities</option>{cities.map(c => <option key={c} value={c}>{c}</option>)}</select>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <div className="content-card empty-panel">Loading academies…</div> : filtered.length ? <section className="academy-grid">
      {filtered.map(academy => <article className="content-card academy-card" key={academy.id}>
        <div className="academy-card-top"><span className="academy-mark"><Dumbbell size={21}/></span><span className="academy-verified"><ShieldCheck size={13}/> Verified listing</span></div>
        <h2>{academy.academy_name}</h2><p className="academy-location"><MapPin size={14}/>{academy.city}</p>
        <p className="academy-description">{academy.description || 'Sports training and coaching programs.'}</p>
        <div className="academy-sports">{academy.sports.map(s => <span key={s}>{s}</span>)}</div>
        <div className="academy-card-footer"><span><Users size={14}/>{academy.plans.length} membership {academy.plans.length === 1 ? 'plan' : 'plans'}</span><button className="button-primary" onClick={() => { setSelected(academy); setPlanId(academy.plans[0]?.id ?? ''); setSuccess(''); setError('') }}>View details</button></div>
      </article>)}
    </section> : <section className="content-card empty-panel"><Dumbbell size={25}/><b>{academies.length ? 'No academies match your filters' : 'No academies listed yet'}</b><span>{academies.length ? 'Try another search or city.' : 'Approved academy listings will appear here once they are added.'}</span></section>}
    {selected && <div className="academy-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setSelected(null) }}>
      <section className="academy-modal content-card" role="dialog" aria-modal="true" aria-labelledby="academy-modal-title">
        <button className="academy-modal-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
        <div className="eyebrow">ACADEMY PROFILE</div><h2 id="academy-modal-title">{selected.academy_name}</h2>
        <p className="academy-location"><MapPin size={14}/>{selected.address}, {selected.city}</p>
        <p className="academy-description">{selected.description || 'Sports training and coaching programs.'}</p>
        {!!selected.facilities.length && <p className="academy-detail-line"><b>Facilities:</b> {selected.facilities.join(' • ')}</p>}
        {!!selected.contact_phone && <p className="academy-detail-line"><Phone size={14}/> {selected.contact_phone}</p>}
        {!!selected.email && <p className="academy-detail-line"><Mail size={14}/> {selected.email}</p>}
        <h3>Membership plans</h3>
        {selected.plans.length ? selected.plans.map(plan => <label className={`academy-plan-option ${planId === plan.id ? 'selected' : ''}`} key={plan.id}><input type="radio" name="academy-plan" value={plan.id} checked={planId === plan.id} onChange={() => setPlanId(plan.id)}/><span><b>{plan.plan_name}</b><small>{plan.description || `${plan.duration_months} month(s)`}</small></span><strong>₹{Number(plan.monthly_fee).toLocaleString('en-IN')}<small>/ month</small></strong></label>) : <p className="muted-note">No active plans have been published yet.</p>}
        <label className="academy-note-label">Message to academy (optional)<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder="Tell the academy about your goals or experience..."/></label>
        {success && <p className="form-success">{success}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button-primary academy-submit" disabled={!planId || submitting} onClick={handleRequest}>{submitting ? 'Sending request…' : 'Request enrollment'}</button>
        <p className="academy-payment-note">No payment is collected in this phase. The academy will contact you to confirm your enrollment.</p>
      </section>
    </div>}
  </>
}
