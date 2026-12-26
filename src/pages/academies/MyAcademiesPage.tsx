import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, GraduationCap, MapPin, Phone, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { cancelAcademyEnrollment, listMyAcademyEnrollments, type AcademyEnrollment } from '../../services/academiesService'

const statusCopy: Record<AcademyEnrollment['status'], string> = { pending: 'Awaiting academy review', approved: 'Enrollment approved', rejected: 'Request declined', cancelled: 'Request cancelled' }
function formatDate(value: string) { return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }

export default function MyAcademiesPage() {
  const { user } = useAuth()
  const [enrollments, setEnrollments] = useState<AcademyEnrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [cancellingId, setCancellingId] = useState('')
  const refresh = useCallback(async () => {
    if (!user) return
    setError('')
    try { setEnrollments(await listMyAcademyEnrollments(user.id)) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load your academy enrollments.') }
    finally { setLoading(false) }
  }, [user])
  useEffect(() => { void refresh() }, [refresh])
  const summary = useMemo(() => ({ active: enrollments.filter(item => item.status === 'approved').length, pending: enrollments.filter(item => item.status === 'pending').length }), [enrollments])
  async function handleCancel(enrollment: AcademyEnrollment) {
    if (!user || !window.confirm('Cancel your enrollment request to ' + enrollment.academy.academy_name + '?')) return
    setCancellingId(enrollment.id); setError(''); setNotice('')
    try { await cancelAcademyEnrollment(enrollment.id, user.id); setNotice('Your pending enrollment request was cancelled.'); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to cancel this request.') }
    finally { setCancellingId('') }
  }
  return <>
    <section className="page-heading"><div><div className="eyebrow">YOUR TRAINING JOURNEY</div><h1>My Academies</h1><p>Track your enrollment requests and membership status in one place.</p></div><Link className="button-secondary" to="/academies"><ArrowLeft size={15}/> Discover academies</Link></section>
    <section className="my-academy-summary" aria-label="Enrollment summary">
      <article className="content-card my-academy-stat"><span><GraduationCap size={18}/></span><div><b>{enrollments.length}</b><small>Total requests</small></div></article>
      <article className="content-card my-academy-stat"><span><CheckCircle2 size={18}/></span><div><b>{summary.active}</b><small>Approved memberships</small></div></article>
      <article className="content-card my-academy-stat"><span><Clock3 size={18}/></span><div><b>{summary.pending}</b><small>Awaiting review</small></div></article>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    {loading ? <section className="content-card empty-panel">Loading your enrollments…</section> : enrollments.length ? <section className="my-academy-list">
      {enrollments.map(enrollment => <article className="content-card my-academy-card" key={enrollment.id}>
        <div className="my-academy-card-heading"><div className="my-academy-identity"><span className="academy-mark"><GraduationCap size={21}/></span><div><h2>{enrollment.academy.academy_name}</h2><p className="academy-location"><MapPin size={14}/>{enrollment.academy.city}{enrollment.academy.address ? ' · ' + enrollment.academy.address : ''}</p></div></div>
          <span className={'enrollment-status status-' + enrollment.status}>{enrollment.status === 'approved' ? <CheckCircle2 size={14}/> : enrollment.status === 'pending' ? <Clock3 size={14}/> : <XCircle size={14}/>} {statusCopy[enrollment.status]}</span></div>
        <div className="my-academy-details"><div><small>Membership plan</small><b>{enrollment.plan.plan_name}</b></div><div><small>Monthly fee</small><b>₹{Number(enrollment.plan.monthly_fee).toLocaleString('en-IN')}</b></div><div><small>Plan duration</small><b>{enrollment.plan.duration_months} {enrollment.plan.duration_months === 1 ? 'month' : 'months'}</b></div><div><small>Requested on</small><b><CalendarDays size={13}/>{formatDate(enrollment.created_at)}</b></div></div>
        {enrollment.player_note && <p className="my-academy-note"><b>Your message:</b> {enrollment.player_note}</p>}{enrollment.reviewed_at && <p className="my-academy-reviewed">Reviewed on {formatDate(enrollment.reviewed_at)}</p>}
        <div className="my-academy-footer"><div className="my-academy-contact">{enrollment.academy.contact_phone && <a href={'tel:' + enrollment.academy.contact_phone}><Phone size={14}/>{enrollment.academy.contact_phone}</a>}{enrollment.academy.email && <a href={'mailto:' + enrollment.academy.email}>{enrollment.academy.email}</a>}</div>
          {enrollment.status === 'pending' && <button className="button-secondary" disabled={cancellingId === enrollment.id} onClick={() => void handleCancel(enrollment)}>{cancellingId === enrollment.id ? 'Cancelling…' : 'Cancel request'}</button>}</div>
      </article>)}</section> : <section className="content-card empty-panel"><GraduationCap size={28}/><b>You haven’t requested an academy membership yet</b><span>Explore approved academies, compare their plans and send an enrollment request.</span><Link className="button-primary" to="/academies">Explore academies</Link></section>}
  </>
}