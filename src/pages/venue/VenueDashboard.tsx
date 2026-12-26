import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Building2, MapPin, Plus, RefreshCw, Pencil, Send, CalendarCheck, Check, X, ToggleLeft, ToggleRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { listSports } from '../../services/sportsService'
import { listVenueTournamentRequests, sendTournamentQuotation, verifyTournamentPayment } from '../../services/tournamentsService'
import { createManagerCourt, listManagerCourts, listVenueBookings, setCourtActive, updateVenueBookingStatus, type ManagerBooking } from '../../services/venueOperationsService'
import type { Sport, Venue, Court, Tournament } from '../../types/database'

type VenueForm = { venue_name: string; description: string; address: string; city: string; postal_code: string; manager_contact: string; court_count: number; turf_count: number; sports: string; amenities: string; view_details: string; latitude: string; longitude: string }
const blankForm: VenueForm = { venue_name: '', description: '', address: '', city: '', postal_code: '', manager_contact: '', court_count: 0, turf_count: 0, sports: '', amenities: '', view_details: '', latitude: '', longitude: '' }
const statusLabel: Record<Venue['status'], string> = { draft: 'Draft', pending: 'Pending Review', approved: 'Approved', rejected: 'Rejected' }
type ManagerCourt = Court & { venue_name: string }

export default function VenueDashboard() {
  const { user, signOut } = useAuth()
  const [venues, setVenues] = useState<Venue[]>([])
  const [courts, setCourts] = useState<ManagerCourt[]>([])
  const [sports, setSports] = useState<Sport[]>([])
  const [bookings, setBookings] = useState<ManagerBooking[]>([])
  const [tournamentRequests, setTournamentRequests] = useState<Tournament[]>([])
  const [quotes, setQuotes] = useState<Record<string, { amount: string; extra: string; note: string }>>({})
  const [form, setForm] = useState<VenueForm>(blankForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [courtOpen, setCourtOpen] = useState(false)
  const [courtVenue, setCourtVenue] = useState('')
  const [courtSport, setCourtSport] = useState('')
  const [courtName, setCourtName] = useState('')
  const [surface, setSurface] = useState('')
  const [indoor, setIndoor] = useState(false)
  const [price, setPrice] = useState('500')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadAll = useCallback(async () => {
    if (!supabase || !user) { setLoading(false); return }
    setLoading(true); setError('')
    try {
      const [venueResult, sportRows, courtRows, bookingRows, tournamentRows] = await Promise.all([
        supabase.from('venues').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
        listSports(), listManagerCourts(user.id), listVenueBookings(user.id), listVenueTournamentRequests(user.id),
      ])
      if (venueResult.error) throw venueResult.error
      setVenues((venueResult.data ?? []) as Venue[])
      setSports(sportRows); setCourts(courtRows); setBookings(bookingRows); setTournamentRequests(tournamentRows)
      setCourtVenue(current => current || venueResult.data?.find(v => v.status === 'approved')?.id || '')
      setCourtSport(current => current || sportRows[0]?.id || '')
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load venue operations.') }
    finally { setLoading(false) }
  }, [user])

  useEffect(() => { void loadAll() }, [loadAll])

  function startEdit(venue: Venue) {
    setEditingId(venue.id)
    setForm({ venue_name: venue.venue_name, description: venue.description ?? '', address: venue.address, city: venue.city, postal_code: venue.postal_code ?? '', manager_contact: venue.manager_contact ?? '', court_count: venue.court_count ?? 0, turf_count: venue.turf_count ?? 0, sports: (venue.sports ?? []).join(', '), amenities: (venue.amenities ?? []).join(', '), view_details: venue.view_details ?? '', latitude: venue.latitude?.toString() ?? '', longitude: venue.longitude?.toString() ?? '' })
    setFormOpen(true); setMessage(''); setError('')
  }
  function startNew() {
    setEditingId(null); setForm(blankForm); setFormOpen(true); setMessage(''); setError('')
  }

  async function saveVenue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user) return
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const status = submitter?.value as 'draft' | 'pending' | undefined
    if (status !== 'draft' && status !== 'pending') return
    setBusy(true); setError(''); setMessage('')
    const payload = { venue_name: form.venue_name.trim(), description: form.description.trim() || null, address: form.address.trim(), city: form.city.trim(), postal_code: form.postal_code.trim() || null, manager_contact: form.manager_contact.trim() || null, court_count: Number(form.court_count), turf_count: Number(form.turf_count), sports: form.sports.split(',').map(v=>v.trim()).filter(Boolean), amenities: form.amenities.split(',').map(v=>v.trim()).filter(Boolean), view_details: form.view_details.trim() || null, latitude: form.latitude ? Number(form.latitude) : null, longitude: form.longitude ? Number(form.longitude) : null, status }
    const result = editingId
      ? await supabase.from('venues').update(payload).eq('id', editingId).eq('owner_id', user.id).select('*').single()
      : await supabase.from('venues').insert({ ...payload, owner_id: user.id }).select('*').single()
    if (result.error) setError(result.error.message)
    else { setMessage(status === 'draft' ? 'Venue saved as draft.' : 'Venue submitted for administrator approval.'); setFormOpen(false); setEditingId(null); setForm(blankForm); await loadAll() }
    setBusy(false)
  }

  async function addCourt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setBusy(true); setError(''); setMessage('')
    try {
      await createManagerCourt({ venueId: courtVenue, ownerId: user.id, sportId: courtSport, courtName, surfaceType: surface, indoor, pricePerHour: Number(price) })
      setCourtName(''); setSurface(''); setMessage('Court added and made available to players.'); setCourtOpen(false); await loadAll()
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to add court.') }
    finally { setBusy(false) }
  }

  async function toggleCourt(court: ManagerCourt) {
    setBusy(true); setError('')
    try { await setCourtActive(court.id, !court.is_active); setMessage(court.is_active ? 'Court hidden from new bookings.' : 'Court is available for new bookings.'); await loadAll() }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to update court.') }
    finally { setBusy(false) }
  }

  async function quoteTournament(id: string) { const q=quotes[id]; if(!q||q.amount.trim()===''||!Number.isFinite(Number(q.amount))||Number(q.amount)<0||q.extra.trim()===''||!Number.isFinite(Number(q.extra))||Number(q.extra)<0){setError('Enter a venue fee and valid non-negative additional charges.');return} setBusy(true);setError('');try{await sendTournamentQuotation(id,Number(q.amount),Number(q.extra||0),q.note||'');setMessage('Quotation sent to player.');await loadAll()}catch(e){setError(e instanceof Error?e.message:'Unable to send quotation.')}finally{setBusy(false)} }
  async function verifyTournament(id: string, received: boolean) { setBusy(true);setError('');try{await verifyTournamentPayment(id,received,received?'Payment received and verified.':'Payment not received or could not be verified.');setMessage(received?'Payment verified. Player can publish the tournament.':'Payment marked not verified.');await loadAll()}catch(e){setError(e instanceof Error?e.message:'Unable to verify payment.')}finally{setBusy(false)} }

  async function changeBooking(bookingId: string, status: 'confirmed' | 'cancelled') {
    setBusy(true); setError('')
    try { await updateVenueBookingStatus(bookingId, status); setMessage(status === 'confirmed' ? 'Booking confirmed.' : 'Booking declined.'); await loadAll() }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to update booking.') }
    finally { setBusy(false) }
  }

  const counts = { all: venues.length, pending: venues.filter(v => v.status === 'pending').length, approved: venues.filter(v => v.status === 'approved').length }
  const approvedVenues = venues.filter(v => v.status === 'approved')
  return <div className="page-container portal-page">
    <div className="page-heading"><div><div className="eyebrow">VENUE OPERATIONS</div><h1>Venue manager dashboard</h1><p>Manage your listings, courts and player reservations.</p></div><div className="venue-toolbar"><Link className="button-secondary" to="/venue/academies"><GraduationCap size={15}/> Manage academies</Link><button className="button-secondary" onClick={() => void signOut()}>Sign out</button></div></div>
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}
    <div className="stats-grid"><article className="stat-card"><span className="stat-icon"><Building2 size={18}/></span><small>Your venues</small><strong>{counts.all}</strong></article><article className="stat-card"><span className="stat-icon"><Send size={18}/></span><small>Pending review</small><strong>{counts.pending}</strong></article><article className="stat-card"><span className="stat-icon"><MapPin size={18}/></span><small>Approved</small><strong>{counts.approved}</strong></article><article className="stat-card"><span className="stat-icon"><CalendarCheck size={18}/></span><small>Booking requests</small><strong>{bookings.filter(b=>b.status==='pending').length}</strong></article></div>
    <section className="content-card">
      <div className="card-heading"><div><h2>Your venue listings</h2><p className="muted-note">Only your own listings are shown here.</p></div><div className="venue-toolbar"><button className="button-secondary" onClick={() => void loadAll()}><RefreshCw size={14}/> Refresh</button><button className="button-primary" onClick={startNew}><Plus size={15}/> Add venue</button></div></div>
      {formOpen && <form className="venue-manager-form auth-form" onSubmit={saveVenue}><h3>{editingId ? 'Edit venue' : 'Create venue listing'}</h3>
        <label>Venue name<input required value={form.venue_name} onChange={e => setForm({...form,venue_name:e.target.value})}/></label>
        <label>Description<textarea value={form.description} onChange={e => setForm({...form,description:e.target.value})}/></label>
        <label>Address<input required value={form.address} onChange={e => setForm({...form,address:e.target.value})}/></label>
        <label>City<input required value={form.city} onChange={e => setForm({...form,city:e.target.value})}/></label>
        <label>Postal code<input value={form.postal_code} onChange={e => setForm({...form,postal_code:e.target.value})}/></label>
        <label>Manager contact number<input value={form.manager_contact} onChange={e=>setForm({...form,manager_contact:e.target.value})} placeholder="Contact number"/></label>
        <div className="form-two-columns"><label>Number of courts<input type="number" min="0" value={form.court_count} onChange={e=>setForm({...form,court_count:Number(e.target.value)})}/></label><label>Number of turfs<input type="number" min="0" value={form.turf_count} onChange={e=>setForm({...form,turf_count:Number(e.target.value)})}/></label></div>
        <label>Sports available (comma separated)<input value={form.sports} onChange={e=>setForm({...form,sports:e.target.value})} placeholder="Football, Badminton, Tennis"/></label>
        <label>Amenities (comma separated)<input value={form.amenities} onChange={e=>setForm({...form,amenities:e.target.value})} placeholder="Parking, changing rooms, showers"/></label>
        <label>Location / map details<textarea value={form.view_details} onChange={e=>setForm({...form,view_details:e.target.value})} placeholder="Landmarks, directions, map link"/></label>
        <div className="form-two-columns"><label>Latitude<input type="number" step="any" value={form.latitude} onChange={e=>setForm({...form,latitude:e.target.value})}/></label><label>Longitude<input type="number" step="any" value={form.longitude} onChange={e=>setForm({...form,longitude:e.target.value})}/></label></div>
        <div className="venue-form-actions"><button className="button-secondary" type="submit" value="draft" disabled={busy}>Save as Draft</button><button className="button-primary" type="submit" value="pending" disabled={busy}>{busy ? 'Saving…' : 'Submit for Approval'}</button><button type="button" className="button-text" onClick={() => setFormOpen(false)}>Cancel</button></div>
      </form>}
      {loading ? <div className="empty-panel">Loading your venues…</div> : venues.length ? <div className="venue-dashboard-grid">{venues.map(venue => <article className="content-card venue-summary" key={venue.id}><div className="card-heading"><h2>{venue.venue_name}</h2><span className={`venue-status-badge status-${venue.status}`}>{statusLabel[venue.status]}</span></div><p>{venue.address}, {venue.city}</p><small>{venue.description || 'No description added.'}</small><small>{venue.court_count} courts · {venue.turf_count} turfs · {(venue.sports ?? []).join(', ') || 'Sports not listed'}</small><small>Amenities: {(venue.amenities ?? []).join(', ') || 'Not listed'}</small>{venue.status !== 'approved' && <button className="button-secondary venue-edit-button" onClick={() => startEdit(venue)}><Pencil size={14}/> Edit listing</button>}</article>)}</div> : <div className="empty-panel"><MapPin/><b>No venue listings yet</b><span>Create your first venue and submit it for review.</span></div>}
    </section>
    <section className="content-card">
      <div className="card-heading"><div><h2>Courts and facilities</h2><p className="muted-note">Add courts to your approved venues and control availability.</p></div><button className="button-primary" disabled={!approvedVenues.length} onClick={()=>setCourtOpen(v=>!v)}><Plus size={15}/> Add court</button></div>
      {courtOpen && <form className="auth-form manager-court-form" onSubmit={addCourt}>
        <label>Approved venue<select required value={courtVenue} onChange={e=>setCourtVenue(e.target.value)}>{approvedVenues.map(v=><option key={v.id} value={v.id}>{v.venue_name}</option>)}</select></label>
        <label>Sport<select required value={courtSport} onChange={e=>setCourtSport(e.target.value)}>{sports.map(s=><option key={s.id} value={s.id}>{s.sport_name}</option>)}</select></label>
        <label>Court / facility name<input required value={courtName} onChange={e=>setCourtName(e.target.value)} placeholder="Court 2"/></label>
        <label>Surface type<input value={surface} onChange={e=>setSurface(e.target.value)} placeholder="Synthetic, wood, turf…"/></label>
        <label>Price per hour (₹)<input type="number" min="0" step="1" required value={price} onChange={e=>setPrice(e.target.value)}/></label>
        <label className="manager-checkbox"><input type="checkbox" checked={indoor} onChange={e=>setIndoor(e.target.checked)}/> Indoor facility</label>
        <button className="button-primary" disabled={busy || !approvedVenues.length || !sports.length}>Save court</button>
      </form>}
      {courts.length ? <div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Venue</th><th>Court</th><th>Price / hour</th><th>Availability</th><th>Action</th></tr></thead><tbody>{courts.map(c=><tr key={c.id}><td>{c.venue_name}</td><td>{c.court_name}</td><td>₹{Number(c.price_per_hour).toLocaleString('en-IN')}</td><td>{c.is_active?'Available':'Hidden'}</td><td><button className="button-secondary" disabled={busy} onClick={()=>void toggleCourt(c)}>{c.is_active?<><ToggleRight size={14}/> Disable</>:<><ToggleLeft size={14}/> Enable</>}</button></td></tr>)}</tbody></table></div> : <p className="muted-note">No courts found for your venues yet.</p>}
    </section>
    <section className="content-card">
      <div className="card-heading"><div><h2>Tournament venue requests</h2><p className="muted-note">Send a quotation and verify payment confirmations from organizers.</p></div><CalendarCheck size={20}/></div>
      {tournamentRequests.length ? <div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Tournament</th><th>Dates</th><th>Organizer ID</th><th>Quotation</th><th>Payment</th><th>Action</th></tr></thead><tbody>{tournamentRequests.map(t=><tr key={t.id}><td>{t.tournament_name}<br/><small>{t.season_label||'Tournament'}</small></td><td>{t.start_date} – {t.end_date}</td><td>{t.created_by.slice(0,8)}</td><td>{t.quotation_status==='pending'||t.quotation_status==='sent'?<div className="auth-form"><input type="number" min="0" step="0.01" required aria-label="Venue fee in rupees" placeholder="Venue fee ₹ (required)" value={quotes[t.id]?.amount??t.quoted_amount?.toString()??''} onChange={e=>setQuotes(q=>({...q,[t.id]:{amount:e.target.value,extra:q[t.id]?.extra??'0',note:q[t.id]?.note??''}}))}/><input type="number" min="0" step="0.01" required aria-label="Additional charges in rupees" placeholder="Extra charges ₹" value={quotes[t.id]?.extra??'0'} onChange={e=>setQuotes(q=>({...q,[t.id]:{amount:q[t.id]?.amount??'',extra:e.target.value,note:q[t.id]?.note??''}}))}/><input placeholder="Note / payment instructions" value={quotes[t.id]?.note??''} onChange={e=>setQuotes(q=>({...q,[t.id]:{amount:q[t.id]?.amount??'',extra:q[t.id]?.extra??'0',note:e.target.value}}))}/><button className="button-primary" disabled={busy} onClick={()=>void quoteTournament(t.id)}>Send quotation</button></div>:<>₹{Number(t.total_amount||0).toLocaleString('en-IN')}<br/><small>{t.quotation_status}</small></>}</td><td>{t.payment_status.replace('_',' ')}</td><td>{t.payment_status==='confirmation_submitted'?<div className="venue-actions"><button className="button-primary" disabled={busy} onClick={()=>void verifyTournament(t.id,true)}><Check size={13}/> Verify received</button><button className="button-danger" disabled={busy} onClick={()=>void verifyTournament(t.id,false)}><X size={13}/> Reject</button></div>:'—'}</td></tr>)}</tbody></table></div>:<div className="empty-panel"><CalendarCheck/><b>No tournament venue requests</b><span>Requests for your approved venues will appear here.</span></div>}
    </section>
    <section className="content-card">
      <div className="card-heading"><div><h2>Player booking requests</h2><p className="muted-note">Confirm or decline pending requests for your courts.</p></div><CalendarCheck size={20}/></div>
      {bookings.length ? <div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Player</th><th>Venue / court</th><th>Time</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>{bookings.map(b=><tr key={b.id}><td>{b.player_name}</td><td>{b.venue_name}<br/><small>{b.court_name}</small></td><td>{new Date(b.starts_at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}<br/><small>Until {new Date(b.ends_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</small></td><td>₹{Number(b.total_amount).toLocaleString('en-IN')}</td><td><span className={`booking-status status-${b.status}`}>{b.status}</span></td><td>{b.status==='pending'?<div className="venue-actions"><button className="button-primary" disabled={busy} onClick={()=>void changeBooking(b.id,'confirmed')}><Check size={13}/> Confirm</button><button className="button-danger" disabled={busy} onClick={()=>void changeBooking(b.id,'cancelled')}><X size={13}/> Decline</button></div>:'—'}</td></tr>)}</tbody></table></div> : <div className="empty-panel"><CalendarCheck/><b>No booking requests yet</b><span>Player requests for your courts will appear here.</span></div>}
    </section>
  </div>
}
