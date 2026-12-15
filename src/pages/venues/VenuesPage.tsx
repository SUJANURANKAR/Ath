import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { MapPin, Plus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { createVenue, deleteOwnedVenue, listActiveVenues, listOwnedVenues, updateOwnedVenue, type CreateVenueInput } from '../../services/venuesService'
import type { Venue } from '../../types/database'

const emptyForm: CreateVenueInput = { venue_name: '', description: '', address: '', city: '', postal_code: null }

export default function VenuesPage() {
  const { user } = useAuth()
  const [venues, setVenues] = useState<Venue[]>([])
  const [form, setForm] = useState<CreateVenueInput>(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    const [active, owned] = await Promise.all([listActiveVenues(), user ? listOwnedVenues(user.id) : Promise.resolve([])])
    const unique = new Map([...active, ...owned].map((venue) => [venue.id, venue]))
    setVenues([...unique.values()])
  }, [user])

  useEffect(() => {
    let active = true
    refresh().catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load venues.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setBusy(true); setError('')
    try {
      await createVenue(user.id, form)
      setForm(emptyForm); setShowForm(false); await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create venue.') }
    finally { setBusy(false) }
  }

  async function handleStatus(venue: Venue) {
    if (!user) return
    setBusy(true); setError('')
    try {
      await updateOwnedVenue(venue.id, user.id, { status: venue.status === 'active' ? 'inactive' : 'active' })
      await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update venue.') }
    finally { setBusy(false) }
  }

  async function handleDelete(venue: Venue) {
    if (!user || !window.confirm(`Delete venue "${venue.venue_name}"?`)) return
    setBusy(true); setError('')
    try { await deleteOwnedVenue(venue.id, user.id); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete venue.') }
    finally { setBusy(false) }
  }

  return <>
    <section className="page-heading"><div><div className="eyebrow">PLAY NEAR YOU</div><h1>Venues</h1><p>Discover sports venues and manage your own listings.</p></div><button className="button-primary" onClick={() => setShowForm((value) => !value)}><Plus size={16}/> Add venue</button></section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {showForm && <form className="content-card auth-form venue-create-form" onSubmit={handleCreate}><h2>List a venue</h2><label>Venue name<input required value={form.venue_name} onChange={(e) => setForm({...form, venue_name:e.target.value})}/></label><label>Description<textarea value={form.description ?? ''} onChange={(e) => setForm({...form, description:e.target.value})}/></label><label>Address<input required value={form.address} onChange={(e) => setForm({...form, address:e.target.value})}/></label><label>City<input required value={form.city} onChange={(e) => setForm({...form, city:e.target.value})}/></label><label>Postal code<input value={form.postal_code ?? ''} onChange={(e) => setForm({...form, postal_code:e.target.value || null})}/></label><button className="button-primary" disabled={busy}>{busy ? 'Saving…' : 'Create venue'}</button></form>}
    {loading ? <div className="content-card empty-panel">Loading venues…</div> : venues.length ? <section className="team-grid">{venues.map((venue) => {const isOwner=venue.owner_id===user?.id;return <article className="content-card team-card" key={venue.id}><div className="team-card-icon"><MapPin/></div><div className="team-card-sport">{venue.status.replace('_',' ')}</div><h2>{venue.venue_name}</h2><p>{venue.address}, {venue.city}</p>{venue.description && <p>{venue.description}</p>}{isOwner && <div className="venue-actions"><button className="button-secondary" disabled={busy} onClick={() => void handleStatus(venue)}>{venue.status==='active'?'Deactivate':'Activate'}</button><button className="button-danger" disabled={busy} onClick={() => void handleDelete(venue)}>Delete</button></div>}</article>})}</section> : <div className="content-card empty-panel"><MapPin/><b>No venues listed yet</b><span>Venue listings will appear here.</span></div>}
  </>
}
