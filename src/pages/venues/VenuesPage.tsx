import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, MapPin, Search, Star, Phone, UserRound, Building2, CheckCircle2 } from 'lucide-react'
import { listVenueDiscovery, listVenueReviews, submitVenueReview, type VenueDiscoveryItem, type VenueReviewItem } from '../../services/venuesService'
import { useAuth } from '../../context/AuthContext'

export default function VenuesPage() {
  const [venues, setVenues] = useState<VenueDiscoveryItem[]>([])
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('all')
  const [selected, setSelected] = useState<VenueDiscoveryItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { user } = useAuth()
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [venueReviews, setVenueReviews] = useState<VenueReviewItem[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewsError, setReviewsError] = useState('')

  useEffect(() => {
    let active = true
    listVenueDiscovery().then(rows => { if (active) setVenues(rows) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to load venues') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function handleReviewSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || !user) {
      setReviewError('Please sign in as a player to submit a review.')
      return
    }
    setReviewSubmitting(true)
    setReviewMessage('')
    setReviewError('')
    try {
      await submitVenueReview(user.id, selected.id, reviewRating, reviewComment)
      setReviewMessage('Your review has been submitted and is visible to other players.')
      setReviewComment('')
      const [refreshedReviews, refreshed] = await Promise.all([listVenueReviews(selected.id), listVenueDiscovery()])
      setVenueReviews(refreshedReviews)
      setVenues(refreshed)
      const updated = refreshed.find(v => v.id === selected.id)
      if (updated) setSelected(updated)
    } catch (e) {
      setReviewError(e instanceof Error ? e.message : 'Unable to submit your review.')
    } finally {
      setReviewSubmitting(false)
    }
  }

  useEffect(() => {
    if (!selected) return
    let active = true
    setReviewsLoading(true)
    setReviewsError('')
    listVenueReviews(selected.id)
      .then(rows => { if (active) setVenueReviews(rows) })
      .catch(e => { if (active) setReviewsError(e instanceof Error ? e.message : 'Unable to load reviews.') })
      .finally(() => { if (active) setReviewsLoading(false) })
    return () => { active = false }
  }, [selected?.id])

  const cities = useMemo(() => [...new Set(venues.map(v => v.city).filter(Boolean))].sort(), [venues])
  const filtered = useMemo(() => venues.filter(v =>
    (city === 'all' || v.city === city) &&
    [v.venue_name, v.description ?? '', v.address, v.city, v.postal_code ?? '', v.owner_name, ...(v.sports ?? [])]
      .some(value => value.toLowerCase().includes(search.toLowerCase().trim()))
  ), [venues, city, search])

  if (selected) return <main className="venue-detail-page">
    <div className="venue-detail-top"><button className="venue-back-button" onClick={() => setSelected(null)}><ArrowLeft size={17}/> Back to venues</button><span className="venue-detail-verified"><CheckCircle2 size={14}/> AthletiQ verified</span></div>
    <section className="venue-detail-hero"><div className="venue-detail-hero-art">{selected.photos?.[0] ? <img src={selected.photos[0]} alt={`${selected.venue_name} sports facility`} onError={event => { event.currentTarget.style.display = 'none' }}/> : <><Building2 size={58}/><span>SPORTS FACILITY</span></>}</div><div className="venue-detail-title"><div className="eyebrow">VENUE DETAILS</div><h1>{selected.venue_name}</h1><p><MapPin size={15}/>{selected.address}, {selected.city}{selected.postal_code ? ' · ' + selected.postal_code : ''}</p><div className="venue-rating-large"><Star size={18} fill="currentColor"/><b>{selected.average_rating === null ? 'New' : selected.average_rating.toFixed(1)}</b><span>{selected.review_count} {selected.review_count === 1 ? 'review' : 'reviews'}</span></div></div></section>
    <div className="venue-detail-columns"><section className="content-card venue-detail-section"><h2>About this venue</h2><p>{selected.description || 'More information about this sports facility will be added soon.'}</p><div className="venue-detail-facts"><div><span>Courts</span><b>{selected.court_count}</b></div><div><span>Turfs</span><b>{selected.turf_count}</b></div><div><span>Sports</span><b>{selected.sports?.length ?? 0}</b></div></div><h3>Sports available</h3><div className="venue-chip-list">{(selected.sports ?? []).length ? selected.sports.map(s => <span key={s}>{s}</span>) : <small>Sports information not provided.</small>}</div><h3>Amenities</h3><div className="venue-chip-list">{(selected.amenities ?? []).length ? selected.amenities.map(a => <span key={a}>{a}</span>) : <small>Amenities information not provided.</small>}</div><div className="venue-review-form-wrap"><h3>Rate this venue</h3><p>Share your experience to help other players.</p><form onSubmit={handleReviewSubmit} className="venue-review-form"><div className="venue-review-stars" role="group" aria-label="Choose your rating">{[1,2,3,4,5].map(star => <button key={star} type="button" aria-pressed={reviewRating === star} aria-label={`${star} out of 5 stars`} title={`${star} out of 5 stars`} className={star <= reviewRating ? 'is-selected' : ''} onClick={() => setReviewRating(star)}><Star size={26} fill="currentColor" strokeWidth={1.8}/></button>)}<span className="venue-review-rating-label">{reviewRating} / 5</span></div><label htmlFor="venue-review-comment">Your review (optional)</label><textarea id="venue-review-comment" value={reviewComment} onChange={e => setReviewComment(e.target.value)} maxLength={1000} placeholder="How was the facility, staff and playing experience?"/><div className="venue-review-form-footer"><small>{reviewComment.length}/1000</small><button type="submit" disabled={reviewSubmitting || !user}>{reviewSubmitting ? 'Submitting…' : 'Submit review'}</button></div>{!user && <small>Please sign in to submit a review.</small>}{reviewMessage && <p className="form-success" role="status">{reviewMessage}</p>}{reviewError && <p className="form-error" role="alert">{reviewError}</p>}</form></div><section className="venue-public-reviews"><div className="venue-public-reviews-heading"><div><h3>Player reviews</h3><p>Reviews shared by players who visited this venue.</p></div><span>{venueReviews.length} {venueReviews.length === 1 ? 'review' : 'reviews'}</span></div>{reviewsLoading ? <p className="venue-reviews-empty">Loading reviews…</p> : reviewsError ? <p className="form-error" role="alert">{reviewsError}</p> : venueReviews.length ? <div className="venue-public-review-list">{venueReviews.map(review => <article className="venue-public-review" key={review.id}><div className="venue-public-review-top"><div className="venue-public-review-avatar">{review.player_name.trim().charAt(0).toUpperCase()}</div><div className="venue-public-review-author"><b>{review.player_name}</b><time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString()}</time></div><div className="venue-public-review-rating"><Star size={14} fill="currentColor"/><b>{review.rating}.0</b></div></div>{review.comment ? <p>{review.comment}</p> : <p className="venue-review-no-comment">Rated this venue without a comment.</p>}</article>)}</div> : <p className="venue-reviews-empty">No written reviews yet. Be the first to share your experience.</p>}</section>{selected.view_details && <><h3>Venue and facility details</h3><p>{selected.view_details}</p></>}</section><aside className="content-card venue-owner-card"><div className="venue-owner-avatar"><UserRound size={23}/></div><div className="eyebrow">VENUE MANAGER</div><h2>{selected.owner_name}</h2><p>Verified venue contact</p>{selected.owner_phone ? <a className="venue-contact-button" href={`tel:${selected.owner_phone}`}><Phone size={15}/> Call {selected.owner_phone}</a> : <p className="muted-note">Contact number not available.</p>}<div className="venue-owner-rating"><Star size={15} fill="currentColor"/><b>{selected.average_rating === null ? 'Not rated yet' : selected.average_rating.toFixed(1) + ' / 5'}</b><span>{selected.review_count} reviews</span></div></aside></div>
  </main>

  return <>
    <section className="page-heading"><div><div className="eyebrow">PLAY NEAR YOU</div><h1>Discover venues</h1><p>Explore sports facilities approved by AthletiQ.</p></div></section>
    <section className="venue-discovery-filters"><label className="search-field"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search venue, sport or location…" aria-label="Search venues"/></label><label className="venue-city-filter"><span>City</span><select value={city} onChange={e => setCity(e.target.value)} aria-label="Filter venues by city"><option value="all">All cities</option>{cities.map(item => <option key={item} value={item}>{item}</option>)}</select></label></section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <div className="content-card empty-panel">Loading approved venues…</div> : filtered.length ? <><div className="venue-results-count"><b>{filtered.length} venues</b><span>Verified sports facilities</span></div><section className="team-grid venue-discovery-grid">{filtered.map(venue => <button type="button" className="content-card venue-discovery-card" key={venue.id} onClick={() => setSelected(venue)}><div className="venue-card-art">{venue.photos?.[0] ? <img src={venue.photos[0]} alt={`${venue.venue_name} sports facility`} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }}/> : <><Building2 size={29}/><span>SPORTS FACILITY</span></>}<span className="venue-verified-pill"><CheckCircle2 size={12}/> Verified</span></div><div className="venue-card-content"><div className="team-card-sport">APPROVED VENUE</div><h2>{venue.venue_name}</h2><div className="venue-card-rating"><Star size={14} fill="currentColor"/><b>{venue.average_rating === null ? 'New' : venue.average_rating.toFixed(1)}</b><span>({venue.review_count} {venue.review_count === 1 ? 'review' : 'reviews'})</span></div><p className="venue-card-location"><MapPin size={13}/>{venue.address}, {venue.city}{venue.postal_code ? ' · ' + venue.postal_code : ''}</p><div className="venue-card-tags">{(venue.sports ?? []).slice(0,3).map(s => <span key={s}>{s}</span>)}{(venue.sports ?? []).length > 3 && <span>+{venue.sports.length - 3}</span>}</div><div className="venue-card-footer"><span><UserRound size={13}/>{venue.owner_name}</span><b>View details <span aria-hidden="true">→</span></b></div></div></button>)}</section></> : <div className="content-card empty-panel"><MapPin/><b>No approved venues found</b><span>{search || city !== 'all' ? 'Try changing your search or city filter.' : 'Approved venue listings will appear here after administrator review.'}</span></div>}
  </>
}
