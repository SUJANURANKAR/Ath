import { useEffect, useMemo, useState } from 'react'
import { MapPin, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import type { Venue } from '../../types/database'

export default function VenuesPage() {
  const [venues, setVenues] = useState<Venue[]>([])
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
      const { data, error: queryError } = await supabase.from('venues').select('*').eq('status', 'approved').order('venue_name')
      if (!active) return
      if (queryError) setError(queryError.message)
      else setVenues((data ?? []) as Venue[])
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [])

  const cities = useMemo(() => [...new Set(venues.map(v => v.city).filter(Boolean))].sort(), [venues])
  const filtered = useMemo(() => venues.filter(v =>
    (city === 'all' || v.city === city) &&
    [v.venue_name, v.description ?? '', v.address, v.city, v.postal_code ?? '']
      .some(value => value.toLowerCase().includes(search.toLowerCase().trim()))
  ), [venues, city, search])

  return <>
    <section className="page-heading"><div><div className="eyebrow">PLAY NEAR YOU</div><h1>Discover venues</h1><p>Explore sports facilities approved by AthletiQ.</p></div></section>
    <section className="venue-discovery-filters">
      <label className="search-field"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search venue, facility or location…" aria-label="Search venues"/></label>
      <label className="venue-city-filter"><span>City</span><select value={city} onChange={e => setCity(e.target.value)} aria-label="Filter venues by city"><option value="all">All cities</option>{cities.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <div className="content-card empty-panel">Loading approved venues…</div> : filtered.length ? <section className="team-grid">{filtered.map(venue => <article className="content-card team-card venue-discovery-card" key={venue.id}>
      <div className="team-card-icon"><MapPin/></div><div className="team-card-sport">APPROVED VENUE</div><h2>{venue.venue_name}</h2>
      <p>{venue.description || 'Sports facility'}</p><div className="venue-address"><MapPin size={14}/><span>{venue.address}, {venue.city}{venue.postal_code ? ` · ${venue.postal_code}` : ''}</span></div>
    </article>)}</section> : <div className="content-card empty-panel"><MapPin/><b>No approved venues found</b><span>{search || city !== 'all' ? 'Try changing your search or city filter.' : 'Approved venue listings will appear here after administrator review.'}</span></div>}
  </>
}
