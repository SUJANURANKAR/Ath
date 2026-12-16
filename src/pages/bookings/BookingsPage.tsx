import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarClock, MapPin, Clock, Ticket, XCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { cancelBooking, createBooking, listBookableCourts, listCourtBookings, listMyBookings, type BookableCourt, type BookingWithCourt } from '../../services/bookingsService'
import type { BusySlot } from '../../services/bookingsService'

function localDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
function money(value: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
}
function dateLabel(value: string) {
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function BookingsPage() {
  const { user } = useAuth()
  const [courts, setCourts] = useState<BookableCourt[]>([])
  const [bookings, setBookings] = useState<BookingWithCourt[]>([])
  const [selectedCourt, setSelectedCourt] = useState('')
  const [day, setDay] = useState(localDate(new Date(Date.now() + 86_400_000)))
  const [startTime, setStartTime] = useState('09:00')
  const [duration, setDuration] = useState('1')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [occupied, setOccupied] = useState<BusySlot[]>([])

  const refresh = useCallback(async () => {
    if (!user) return
    const [availableCourts, mine] = await Promise.all([listBookableCourts(), listMyBookings(user.id)])
    setCourts(availableCourts)
    setBookings(mine)
    setSelectedCourt(current => availableCourts.some(c => c.id === current) ? current : availableCourts[0]?.id ?? '')
  }, [user])

  useEffect(() => {
    let active = true
    refresh().catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to load bookings.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh])

  const court = useMemo(() => courts.find(c => c.id === selectedCourt) ?? null, [courts, selectedCourt])

  useEffect(() => {
    let active = true
    if (!selectedCourt || !day) { setOccupied([]); return }
    listCourtBookings(selectedCourt, day)
      .then(rows => { if (active) setOccupied(rows) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to check court availability.') })
    return () => { active = false }
  }, [selectedCourt, day])

  const start = new Date(`${day}T${startTime}:00`)
  const end = new Date(start.getTime() + Number(duration) * 3_600_000)
  const overlaps = occupied.some(b => new Date(b.starts_at) < end && new Date(b.ends_at) > start)
  const validTime = Number.isFinite(start.getTime()) && start.getTime() > Date.now() && Number(duration) > 0 && Number(duration) <= 4

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !court) return
    setBusy(true); setError(''); setMessage('')
    try {
      await createBooking({ court, playerId: user.id, startsAt: start.toISOString(), endsAt: end.toISOString() })
      setMessage('Booking request submitted. It is pending venue confirmation.')
      await refresh()
      setOccupied(await listCourtBookings(court.id, day))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to submit booking.')
    } finally { setBusy(false) }
  }

  async function cancel(id: string) {
    if (!user) return
    setBusy(true); setError(''); setMessage('')
    try {
      await cancelBooking(id, user.id)
      setMessage('Pending booking cancelled.')
      await refresh()
      if (selectedCourt) setOccupied(await listCourtBookings(selectedCourt, day))
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to cancel booking.') }
    finally { setBusy(false) }
  }

  return <>
    <section className="page-heading"><div><div className="eyebrow">PLAY & RESERVE</div><h1>Book a court</h1><p>Choose an approved venue, check the schedule and request your slot.</p></div></section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="form-success" role="status">{message}</p>}
    <div className="booking-layout">
      <form className="content-card auth-form booking-form" onSubmit={submitBooking}>
        <div className="card-heading"><div><h2>New booking request</h2><p>Select a court and preferred time.</p></div><CalendarClock size={21}/></div>
        {loading ? <p className="muted-note">Loading courts…</p> : !courts.length ? <p className="muted-note">No active courts at approved venues are available yet.</p> : <>
          <label>Venue and court<select required value={selectedCourt} onChange={e => setSelectedCourt(e.target.value)}>{courts.map(c => <option key={c.id} value={c.id}>{c.venue_name} — {c.court_name} ({c.venue_city})</option>)}</select></label>
          {court && <div className="booking-court-summary"><b>{court.venue_name}</b><span>{court.venue_address}, {court.venue_city}</span><span>{court.surface_type || 'Sports court'} · {court.is_indoor ? 'Indoor' : 'Outdoor'}</span><strong>{money(Number(court.price_per_hour))} / hour</strong></div>}
          <label>Date<input type="date" min={localDate(new Date())} value={day} onChange={e => setDay(e.target.value)} required/></label>
          <div className="form-two-columns">
            <label>Start time<input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required/></label>
            <label>Duration<select value={duration} onChange={e => setDuration(e.target.value)}><option value="1">1 hour</option><option value="1.5">1.5 hours</option><option value="2">2 hours</option><option value="3">3 hours</option><option value="4">4 hours</option></select></label>
          </div>
          <div className="booking-price-row"><span>Estimated total</span><strong>{court ? money(Number(court.price_per_hour) * Number(duration)) : '—'}</strong></div>
          {overlaps && <p className="form-error">This time overlaps an existing pending or confirmed booking. Choose another time.</p>}
          {!overlaps && validTime && <p className="form-success">This slot appears available. Final availability is checked by the database when you submit.</p>}
          <button className="button-primary" type="submit" disabled={busy || !validTime || overlaps}>{busy ? 'Submitting…' : 'Request booking'}</button>
        </>}
      </form>
      <section className="content-card booking-availability"><div className="card-heading"><div><h2>Existing reservations</h2><p>Pending and confirmed bookings for this court and date.</p></div><Clock size={20}/></div>
        {!court ? <p className="muted-note">Choose a court to view its schedule.</p> : occupied.length ? occupied.map(b => <div className="booking-slot" key={b.id}><b>{new Date(b.starts_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})} – {new Date(b.ends_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</b><span className={`booking-status status-${b.status}`}>{b.status}</span></div>) : <div className="empty-panel"><Clock/><b>No reservations for this date</b><span>Choose your preferred time.</span></div>}
      </section>
    </div>
    <section className="content-card booking-history"><div className="card-heading"><div><h2>My bookings</h2><p>Track requests and upcoming court reservations.</p></div><Ticket size={20}/></div>
      {loading ? <p className="muted-note">Loading your bookings…</p> : bookings.length ? <div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Venue / court</th><th>Time</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>{bookings.map(b=><tr key={b.id}><td><b>{b.venue_name}</b><br/><small>{b.court_name} · {b.venue_city}</small></td><td>{dateLabel(b.starts_at)}<br/><small>Until {new Date(b.ends_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</small></td><td>{money(Number(b.total_amount))}</td><td><span className={`booking-status status-${b.status}`}>{b.status}</span></td><td>{b.status==='pending' ? <button className="button-danger" disabled={busy} onClick={()=>void cancel(b.id)}><XCircle size={13}/> Cancel</button> : '—'}</td></tr>)}</tbody></table></div> : <div className="empty-panel"><Ticket/><b>No bookings yet</b><span>Your booking requests will appear here.</span></div>}
    </section>
  </>
}
