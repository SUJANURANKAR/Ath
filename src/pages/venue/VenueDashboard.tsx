import { useCallback, useEffect, useState } from 'react'
import { Building2, MapPin, RefreshCw } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import type { Venue } from '../../types/database'

export default function VenueDashboard() {
  const { user, signOut } = useAuth()
  const [venues, setVenues] = useState<Venue[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadVenues = useCallback(async () => {
    if (!supabase || !user) return
    setLoading(true)
    setError('')
    const { data, error: queryError } = await supabase.from('venues').select('*').eq('owner_id', user.id).order('created_at', { ascending: false })
    if (queryError) setError(queryError.message)
    else setVenues(data ?? [])
    setLoading(false)
  }, [user])

  useEffect(() => { void loadVenues() }, [loadVenues])

  const active = venues.filter(venue => venue.status === 'active').length
  return (
    <div className="page-container portal-page">
      <div className="page-heading">
        <div><div className="eyebrow">VENUE OPERATIONS</div><h1>Venue manager dashboard</h1><p>Manage your sports venue listings and monitor their status.</p></div>
        <button className="button-secondary" onClick={() => void signOut()}>Sign out</button>
      </div>
      <div className="stats-grid">
        <article className="stat-card"><span className="stat-icon"><Building2 size={18}/></span><small>Your venues</small><strong>{venues.length}</strong></article>
        <article className="stat-card"><span className="stat-icon"><MapPin size={18}/></span><small>Active listings</small><strong>{active}</strong></article>
      </div>
      <section className="content-card">
        <div className="card-heading"><div><h2>Your facilities</h2><p className="muted-note">Venue listings linked to your manager account.</p></div><button className="button-secondary" onClick={() => void loadVenues()}><RefreshCw size={14}/> Refresh</button></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading ? <div className="empty-panel">Loading your venues…</div> : venues.length === 0 ? <div className="empty-panel"><MapPin size={22}/><b>No venues registered yet</b><span>Venue listings you create will appear here.</span><a className="button-primary" href="/venues">Open venue listings</a></div> : (
          <div className="venue-dashboard-grid">{venues.map(venue => <article className="content-card venue-summary" key={venue.id}><div className="card-heading"><h2>{venue.venue_name}</h2><span className="status-tag">{venue.status.replace('_', ' ')}</span></div><p>{venue.address}, {venue.city}</p><small>{venue.description || 'No description added.'}</small></article>)}</div>
        )}
      </section>
      <section className="content-card"><h2>Facility and court operations</h2><p className="muted-note">Your current database schema supports venue listings only. Court inventory, availability calendars, pricing and booking requests need their own tables and workflows before they can be shown here.</p></section>
    </div>
  )
}
