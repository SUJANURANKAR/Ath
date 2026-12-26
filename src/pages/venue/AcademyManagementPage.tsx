import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, GraduationCap, Plus, RefreshCw, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'

type Academy = { id: string; academy_name: string; description: string | null; address: string; city: string; approval_status: string; is_active: boolean }
type Plan = { id: string; academy_id: string; plan_name: string; monthly_fee: number; duration_months: number; is_active: boolean }
type QueryClient = { from: (table: string) => any }
const db = () => { if (!supabase) throw new Error('Supabase is not configured.'); return supabase as unknown as QueryClient }
type Enrollment = { id: string; player_id: string; academy_id: string; plan_id: string; status: string; player_note: string | null; created_at: string; profiles?: { full_name: string | null; email: string | null }; academies?: { academy_name: string }; academy_membership_plans?: { plan_name: string } }

export default function AcademyManagementPage() {
  const { user } = useAuth()
  const [academies, setAcademies] = useState<Academy[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [requests, setRequests] = useState<Enrollment[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [planName, setPlanName] = useState('Monthly Training')
  const [fee, setFee] = useState('2500')
  const [duration, setDuration] = useState('1')
  const [selectedAcademy, setSelectedAcademy] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = useCallback(async () => {
    if (!supabase || !user) return
    setLoading(true); setError('')
    try {
      const [a, p, e] = await Promise.all([
        db().from('academies').select('id,academy_name,description,address,city,approval_status,is_active').eq('owner_id', user.id).order('created_at', { ascending: false }),
        supabase.from('academy_membership_plans').select('id,academy_id,plan_name,monthly_fee,duration_months,is_active').order('created_at', { ascending: false }),
        supabase.from('academy_enrollments').select('id,player_id,academy_id,plan_id,status,player_note,created_at,profiles(full_name,email),academies(academy_name),academy_membership_plans(plan_name)').order('created_at', { ascending: false }),
      ])
      if (a.error) throw a.error
      if (p.error) throw p.error
      if (e.error) throw e.error
      setAcademies((a.data ?? []) as Academy[])
      setPlans((p.data ?? []) as Plan[])
      setRequests((e.data ?? []) as unknown as Enrollment[])
      setSelectedAcademy(current => current || a.data?.[0]?.id || '')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load academy management.') }
    finally { setLoading(false) }
  }, [user])

  useEffect(() => { void refresh() }, [refresh])

  async function createAcademy(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !user) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { data, error: insertError } = await supabase.from('academies').insert({ owner_id: user.id, academy_name: name.trim(), description: description.trim() || null, address: address.trim(), city: city.trim(), sports: ['Football'], facilities: ['Coaching', 'Changing rooms'], approval_status: 'pending', is_active: true }).select('id').single()
      if (insertError) throw insertError
      setSelectedAcademy(data.id); setName(''); setDescription(''); setAddress(''); setCity('')
      setNotice('Academy submitted. An administrator must approve it before players can discover it.')
      await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create academy.') }
    finally { setBusy(false) }
  }

  async function createPlan(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !selectedAcademy) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { error: insertError } = await supabase.from('academy_membership_plans').insert({ academy_id: selectedAcademy, plan_name: planName.trim(), monthly_fee: Number(fee), duration_months: Number(duration), benefits: ['Coached training', 'Progress tracking'], is_active: true })
      if (insertError) throw insertError
      setNotice('Membership plan created.'); await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create membership plan.') }
    finally { setBusy(false) }
  }

  async function review(enrollmentId: string, status: 'approved' | 'rejected') {
    if (!supabase || !user) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { error: updateError } = await supabase.from('academy_enrollments').update({ status, reviewed_at: new Date().toISOString(), reviewed_by: user.id }).eq('id', enrollmentId).eq('status', 'pending')
      if (updateError) throw updateError
      setNotice(status === 'approved' ? 'Enrollment approved.' : 'Enrollment rejected.')
      await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to review enrollment.') }
    finally { setBusy(false) }
  }

  const ownAcademyIds = new Set(academies.map(a => a.id))
  const ownPlans = plans.filter(p => ownAcademyIds.has(p.academy_id))
  const ownRequests = requests.filter(r => ownAcademyIds.has(r.academy_id))
  return <div className="page-container portal-page">
    <section className="page-heading"><div><div className="eyebrow">ACADEMY OPERATIONS</div><h1>Academy management</h1><p>Create academy listings, publish membership plans and review player enrollment requests.</p></div><Link className="button-secondary" to="/venue"><ArrowLeft size={15}/> Venue dashboard</Link></section>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    <section className="content-card">
      <div className="card-heading"><div><h2>Your academies</h2><p className="muted-note">New listings require administrator approval before appearing to players.</p></div><button className="button-secondary" onClick={() => void refresh()}><RefreshCw size={14}/> Refresh</button></div>
      {loading ? <div className="empty-panel">Loading academies…</div> : academies.length ? <div className="venue-dashboard-grid">{academies.map(a => <article className="content-card venue-summary" key={a.id}><h3>{a.academy_name}</h3><p>{a.address}, {a.city}</p><span className={'venue-status-badge status-' + a.approval_status}>{a.approval_status}</span><small>{a.is_active ? 'Active listing' : 'Inactive listing'}</small></article>)}</div> : <p className="muted-note">No academy listings yet.</p>}
      <form className="auth-form venue-manager-form" onSubmit={createAcademy}><h3><GraduationCap size={18}/> Create academy listing</h3><label>Academy name<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Description<textarea value={description} onChange={e=>setDescription(e.target.value)}/></label><label>Address<input required value={address} onChange={e=>setAddress(e.target.value)}/></label><label>City<input required value={city} onChange={e=>setCity(e.target.value)}/></label><button className="button-primary" disabled={busy}>{busy ? 'Saving…' : 'Submit academy for approval'}</button></form>
    </section>
    <section className="content-card"><div className="card-heading"><div><h2>Membership plans</h2><p className="muted-note">Plans are available to players after academy approval.</p></div></div>
      <form className="auth-form venue-manager-form" onSubmit={createPlan}><label>Academy<select required value={selectedAcademy} onChange={e=>setSelectedAcademy(e.target.value)}><option value="">Select academy</option>{academies.map(a=><option key={a.id} value={a.id}>{a.academy_name}</option>)}</select></label><label>Plan name<input required value={planName} onChange={e=>setPlanName(e.target.value)}/></label><div className="form-two-columns"><label>Monthly fee (₹)<input type="number" min="0" required value={fee} onChange={e=>setFee(e.target.value)}/></label><label>Duration (months)<input type="number" min="1" required value={duration} onChange={e=>setDuration(e.target.value)}/></label></div><button className="button-primary" disabled={busy || !selectedAcademy}><Plus size={14}/> Add membership plan</button></form>
      {ownPlans.length ? <div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Academy</th><th>Plan</th><th>Monthly fee</th><th>Duration</th><th>Status</th></tr></thead><tbody>{ownPlans.map(p=><tr key={p.id}><td>{academies.find(a=>a.id===p.academy_id)?.academy_name}</td><td>{p.plan_name}</td><td>₹{Number(p.monthly_fee).toLocaleString('en-IN')}</td><td>{p.duration_months} months</td><td>{p.is_active?'Active':'Inactive'}</td></tr>)}</tbody></table></div> : <p className="muted-note">No membership plans yet.</p>}
    </section>
    <section className="content-card"><div className="card-heading"><div><h2>Enrollment requests</h2><p className="muted-note">Review requests for academies you own.</p></div></div>
      {ownRequests.length ? <div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Player</th><th>Academy / plan</th><th>Message</th><th>Status</th><th>Actions</th></tr></thead><tbody>{ownRequests.map(r=><tr key={r.id}><td>{r.profiles?.full_name || r.profiles?.email || r.player_id.slice(0,8)}</td><td>{r.academies?.academy_name}<br/><small>{r.academy_membership_plans?.plan_name}</small></td><td>{r.player_note || '—'}</td><td>{r.status}</td><td>{r.status === 'pending' ? <div className="venue-actions"><button className="button-primary" disabled={busy} onClick={()=>void review(r.id,'approved')}><Check size={13}/> Approve</button><button className="button-danger" disabled={busy} onClick={()=>void review(r.id,'rejected')}><X size={13}/> Reject</button></div> : '—'}</td></tr>)}</tbody></table></div> : <div className="empty-panel">No enrollment requests yet.</div>}
    </section>
  </div>
}
