import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Building2, MapPin, Plus, RefreshCw, Pencil, Send } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import type { Venue } from '../../types/database'

type VenueForm = { venue_name: string; description: string; address: string; city: string; postal_code: string }
const blankForm: VenueForm = { venue_name: '', description: '', address: '', city: '', postal_code: '' }
const statusLabel: Record<Venue['status'], string> = { draft: 'Draft', pending: 'Pending Review', approved: 'Approved', rejected: 'Rejected' }

export default function VenueDashboard() {
  const { user, signOut } = useAuth()
  const [venues, setVenues] = useState<Venue[]>([])
  const [form, setForm] = useState<VenueForm>(blankForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadVenues = useCallback(async () => {
    if (!supabase || !user) { setLoading(false); return }
    setLoading(true); setError('')
    const { data, error: queryError } = await supabase.from('venues').select('*').eq('owner_id', user.id).order('created_at', { ascending: false })
    if (queryError) setError(queryError.message)
    else setVenues((data ?? []) as Venue[])
    setLoading(false)
  }, [user])

  useEffect(() => { void loadVenues() }, [loadVenues])

  function startEdit(venue: Venue) {
    setEditingId(venue.id)
    setForm({ venue_name: venue.venue_name, description: venue.description ?? '', address: venue.address, city: venue.city, postal_code: venue.postal_code ?? '' })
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
    const payload = { venue_name: form.venue_name.trim(), description: form.description.trim() || null, address: form.address.trim(), city: form.city.trim(), postal_code: form.postal_code.trim() || null, status }
    const result = editingId
      ? await supabase.from('venues').update(payload).eq('id', editingId).eq('owner_id', user.id).select('*').single()
      : await supabase.from('venues').insert({ ...payload, owner_id: user.id }).select('*').single()
    if (result.error) setError(result.error.message)
    else {
      setMessage(status === 'draft' ? 'Venue saved as draft.' : 'Venue submitted for administrator approval.')
      setFormOpen(false); setEditingId(null); setForm(blankForm); await loadVenues()
    }
    setBusy(false)
  }

  const counts = { all: venues.length, pending: venues.filter(v => v.status === 'pending').length, approved: venues.filter(v => v.status === 'approved').length }
  return <div className="page-container portal-page">
    <div className="page-heading"><div><div className="eyebrow">VENUE OPERATIONS</div><h1>Venue manager dashboard</h1><p>Create listings and submit them for administrator approval.</p></div><button className="button-secondary" onClick={() => void signOut()}>Sign out</button></div>
    <div className="stats-grid"><article className="stat-card"><span className="stat-icon"><Building2 size={18}/></span><small>Your venues</small><strong>{counts.all}</strong></article><article className="stat-card"><span className="stat-icon"><Send size={18}/></span><small>Pending review</small><strong>{counts.pending}</strong></article><article className="stat-card"><span className="stat-icon"><MapPin size={18}/></span><small>Approved</small><strong>{counts.approved}</strong></article></div>
    <section className="content-card">
      <div className="card-heading"><div><h2>Your venue listings</h2><p className="muted-note">Only your own listings are shown here.</p></div><div className="venue-toolbar"><button className="button-secondary" onClick={() => void loadVenues()}><RefreshCw size={14}/> Refresh</button><button className="button-primary" onClick={startNew}><Plus size={15}/> Add venue</button></div></div>
      {message && <p className="form-success" role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}
      {formOpen && <form className="venue-manager-form auth-form" onSubmit={saveVenue}>
        <h3>{editingId ? 'Edit venue' : 'Create venue listing'}</h3>
        <label>Venue name<input required value={form.venue_name} onChange={e => setForm({...form,venue_name:e.target.value})}/></label>
        <label>Description<textarea value={form.description} onChange={e => setForm({...form,description:e.target.value})}/></label>
        <label>Address<input required value={form.address} onChange={e => setForm({...form,address:e.target.value})}/></label>
        <label>City<input required value={form.city} onChange={e => setForm({...form,city:e.target.value})}/></label>
        <label>Postal code<input value={form.postal_code} onChange={e => setForm({...form,postal_code:e.target.value})}/></label>
        <div className="venue-form-actions"><button className="button-secondary" type="submit" value="draft" disabled={busy}>Save as Draft</button><button className="button-primary" type="submit" value="pending" disabled={busy}>{busy ? 'Saving…' : editingId && venues.find(v => v.id === editingId)?.status === 'rejected' ? 'Resubmit for Approval' : 'Submit for Approval'}</button><button type="button" className="button-text" onClick={() => setFormOpen(false)}>Cancel</button></div>
      </form>}
      {loading ? <div className="empty-panel">Loading your venues…</div> : venues.length ? <div className="venue-dashboard-grid">{venues.map(venue => <article className="content-card venue-summary" key={venue.id}>
        <div className="card-heading"><h2>{venue.venue_name}</h2><span className={`venue-status-badge status-${venue.status}`}>{statusLabel[venue.status]}</span></div>
        <p>{venue.address}, {venue.city}{venue.postal_code ? ` · ${venue.postal_code}` : ''}</p><small>{venue.description || 'No description added.'}</small>
        {venue.status !== 'approved' && <button className="button-secondary venue-edit-button" onClick={() => startEdit(venue)}><Pencil size={14}/> Edit listing</button>}
        {venue.status === 'approved' && <p className="muted-note">This listing is approved and visible to players. Contact an administrator if it needs changes.</p>}
      </article>)}</div> : <div className="empty-panel"><MapPin size={22}/><b>No venue listings yet</b><span>Create your first venue and submit it for review.</span></div>}
    </section>
  </div>
}
