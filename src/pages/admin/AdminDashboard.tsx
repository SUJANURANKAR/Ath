import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, Users, Building2, RefreshCw, Check, X, Trophy, CalendarDays } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import type { Profile, Venue } from '../../types/database'

type ManagedRole = 'player' | 'venue_manager' | 'coach'
type ReviewStatus = 'approved' | 'rejected'
const venueStatusLabel: Record<Venue['status'], string> = {
  draft: 'Draft',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
}

export default function AdminDashboard() {
  const { user, signOut } = useAuth()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [venues, setVenues] = useState<Venue[]>([])
  const [tournaments, setTournaments] = useState<{ id: string; tournament_name: string; status: string; start_date: string; end_date: string }[]>([])
  const [matches, setMatches] = useState<{ id: string; match_title: string; status: string; scheduled_at: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    setError('')
    const [profileResult, venueResult, tournamentResult, matchResult] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('venues').select('*').order('created_at', { ascending: false }),
      supabase.from('tournaments').select('id,tournament_name,status,start_date,end_date').order('start_date'),
      supabase.from('matches').select('id,match_title,status,scheduled_at').order('scheduled_at'),
    ])
    if (profileResult.error) setError(profileResult.error.message)
    else setProfiles((profileResult.data ?? []) as Profile[])
    if (venueResult.error) setError(venueResult.error.message)
    else setVenues((venueResult.data ?? []) as Venue[])
    if (tournamentResult.error) setError(tournamentResult.error.message)
    else setTournaments(tournamentResult.data ?? [])
    if (matchResult.error) setError(matchResult.error.message)
    else setMatches(matchResult.data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { void loadDashboard() }, [loadDashboard])

  async function changeRole(profile: Profile, role: ManagedRole) {
    if (!supabase || profile.id === user?.id) return
    setBusyId(profile.id)
    setMessage('')
    setError('')
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ role })
      .eq('id', profile.id)
    if (updateError) setError(updateError.message)
    else {
      setMessage(`${profile.full_name} is now ${role === 'venue_manager' ? 'a venue manager' : role === 'coach' ? 'a coach' : 'a player'}.`)
      await loadDashboard()
    }
    setBusyId(null)
  }

  async function reviewVenue(venue: Venue, status: ReviewStatus) {
    if (!supabase) return
    setBusyId(venue.id)
    setMessage('')
    setError('')

    // Deliberately update only status; the database trigger rejects other changes.
    const { error: updateError } = await supabase
      .from('venues')
      .update({ status })
      .eq('id', venue.id)

    if (updateError) setError(updateError.message)
    else {
      setMessage(`${venue.venue_name} marked ${status}.`)
      await loadDashboard()
    }
    setBusyId(null)
  }

  const venueManagers = profiles.filter(profile => profile.role === 'venue_manager').length
  const players = profiles.filter(profile => profile.role === 'player').length
  const pendingManagerRequests = profiles.filter(profile => profile.requested_role === 'venue_manager' && profile.role !== 'venue_manager').length
  const pendingCoachRequests = profiles.filter(profile => profile.requested_role === 'coach' && profile.role !== 'coach').length
  const liveTournaments = tournaments.filter(t => t.status === 'in_progress')
  const upcomingTournaments = tournaments.filter(t => t.status === 'upcoming' || t.status === 'registration_open')
  const liveMatches = matches.filter(m => m.status === 'ongoing')
  const upcomingMatches = matches.filter(m => m.status === 'scheduled' && new Date(m.scheduled_at) >= new Date())
  const orderedVenues = [...venues].sort((a, b) =>
    (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1)
    || b.created_at.localeCompare(a.created_at)
  )

  return (
    <div className="page-container portal-page">
      <div className="page-heading">
        <div><div className="eyebrow">PLATFORM CONTROL</div><h1>Admin dashboard</h1><p>Manage AthletiQ accounts, venues and platform access.</p></div>
        <button className="button-secondary" onClick={() => void signOut()}>Sign out</button>
      </div>
      <div className="stats-grid">
        <article className="stat-card"><span className="stat-icon"><Users size={18}/></span><small>Total accounts</small><strong>{profiles.length}</strong></article>
        <article className="stat-card"><span className="stat-icon"><Users size={18}/></span><small>Players</small><strong>{players}</strong></article>
        <article className="stat-card"><span className="stat-icon"><Building2 size={18}/></span><small>Verified venue managers</small><strong>{venueManagers}</strong></article>
        <article className="stat-card"><span className="stat-icon"><Users size={18}/></span><small>Pending manager approvals</small><strong>{pendingManagerRequests}</strong></article>
        <article className="stat-card"><span className="stat-icon"><ShieldCheck size={18}/></span><small>Pending coach approvals</small><strong>{pendingCoachRequests}</strong></article>
        <article className="stat-card"><span className="stat-icon"><ShieldCheck size={18}/></span><small>Your access</small><strong>Admin</strong></article>
      </div>

      {message && <p className="form-success" role="status">{message}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      <section className="competition-section">
        <div className="competition-heading">
          <div><div className="eyebrow">SPORTS ACTIVITY</div><h2>Competition overview</h2><p>Track what's happening now and what's coming next across AthletiQ.</p></div>
          <button className="button-secondary" onClick={() => void loadDashboard()}><RefreshCw size={14}/> Refresh activity</button>
        </div>
        <div className="competition-metrics">
          <article className="competition-metric metric-live"><span className="competition-metric-icon"><Trophy size={19}/></span><div><small>Live tournaments</small><strong>{liveTournaments.length}</strong><span>{liveTournaments.length ? 'Currently in progress' : 'No tournaments in progress'}</span></div></article>
          <article className="competition-metric"><span className="competition-metric-icon"><Trophy size={19}/></span><div><small>Upcoming tournaments</small><strong>{upcomingTournaments.length}</strong><span>Open or scheduled events</span></div></article>
          <article className="competition-metric metric-live"><span className="competition-metric-icon"><CalendarDays size={19}/></span><div><small>Live matches</small><strong>{liveMatches.length}</strong><span>{liveMatches.length ? 'Matches underway' : 'No matches underway'}</span></div></article>
          <article className="competition-metric"><span className="competition-metric-icon"><CalendarDays size={19}/></span><div><small>Upcoming matches</small><strong>{upcomingMatches.length}</strong><span>Scheduled fixtures ahead</span></div></article>
        </div>
        <div className="competition-lists">
          <article className="competition-list-card">
            <div className="competition-list-heading"><span className="competition-list-icon live-icon"><Trophy size={16}/></span><div><h3>Live tournaments</h3><p>Competitions happening now</p></div><span className="competition-count">{liveTournaments.length}</span></div>
            {liveTournaments.length ? <div className="competition-items">{liveTournaments.map(t => <div className="competition-item" key={t.id}><span className="activity-dot live-dot"/><div><b>{t.tournament_name}</b><small>{t.start_date} – {t.end_date}</small></div><span className="activity-pill live-pill">Live</span></div>)}</div> : <div className="competition-empty"><span className="empty-sport-icon"><Trophy size={21}/></span><b>No tournaments live right now</b><p>When an event moves to in progress, it will appear here.</p></div>}
          </article>
          <article className="competition-list-card">
            <div className="competition-list-heading"><span className="competition-list-icon"><Trophy size={16}/></span><div><h3>Upcoming tournaments</h3><p>Next competitions on the calendar</p></div><span className="competition-count">{upcomingTournaments.length}</span></div>
            {upcomingTournaments.length ? <div className="competition-items">{upcomingTournaments.slice(0,5).map(t => <div className="competition-item" key={t.id}><span className="activity-dot upcoming-dot"/><div><b>{t.tournament_name}</b><small>Starts {new Date(t.start_date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</small></div><span className="activity-pill upcoming-pill">{t.status === 'registration_open' ? 'Registration' : 'Upcoming'}</span></div>)}</div> : <div className="competition-empty"><span className="empty-sport-icon"><Trophy size={21}/></span><b>No upcoming tournaments</b><p>Newly scheduled competitions will appear here.</p></div>}
          </article>
          <article className="competition-list-card">
            <div className="competition-list-heading"><span className="competition-list-icon live-icon"><CalendarDays size={16}/></span><div><h3>Live matches</h3><p>Fixtures currently underway</p></div><span className="competition-count">{liveMatches.length}</span></div>
            {liveMatches.length ? <div className="competition-items">{liveMatches.map(m => <div className="competition-item" key={m.id}><span className="activity-dot live-dot"/><div><b>{m.match_title}</b><small>{new Date(m.scheduled_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small></div><span className="activity-pill live-pill">Live</span></div>)}</div> : <div className="competition-empty"><span className="empty-sport-icon"><CalendarDays size={21}/></span><b>No matches in progress</b><p>Live fixtures will be highlighted here as they begin.</p></div>}
          </article>
          <article className="competition-list-card">
            <div className="competition-list-heading"><span className="competition-list-icon"><CalendarDays size={16}/></span><div><h3>Upcoming matches</h3><p>Next scheduled fixtures</p></div><span className="competition-count">{upcomingMatches.length}</span></div>
            {upcomingMatches.length ? <div className="competition-items">{upcomingMatches.slice(0,5).map(m => <div className="competition-item" key={m.id}><span className="activity-dot upcoming-dot"/><div><b>{m.match_title}</b><small>{new Date(m.scheduled_at).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</small></div><span className="activity-pill upcoming-pill">Scheduled</span></div>)}</div> : <div className="competition-empty"><span className="empty-sport-icon"><CalendarDays size={21}/></span><b>No upcoming matches</b><p>Scheduled matches will appear here.</p></div>}
          </article>
        </div>
      </section>

      <section className="content-card">
        <div className="card-heading">
          <div><h2>Venue Approval Queue</h2><p className="muted-note">Pending submissions appear first. Review venue details before approving or rejecting.</p></div>
          <button className="button-secondary" onClick={() => void loadDashboard()}><RefreshCw size={14}/> Refresh</button>
        </div>
        {loading ? <div className="empty-panel">Loading venue submissions…</div> : orderedVenues.length === 0 ? <div className="empty-panel">No venue listings found.</div> : (
          <div className="venue-dashboard-grid">
            {orderedVenues.map(venue => (
              <article className="content-card venue-summary" key={venue.id}>
                <div className="card-heading">
                  <h2>{venue.venue_name}</h2>
                  <span className={`venue-status-badge status-${venue.status}`}>{venueStatusLabel[venue.status]}</span>
                </div>
                <p>{venue.address}, {venue.city}{venue.postal_code ? ` · ${venue.postal_code}` : ''}</p>
                <small>{venue.description || 'No description added.'}</small>
                <small>Owner: {profiles.find(profile => profile.id === venue.owner_id)?.full_name ?? venue.owner_id}</small>
                {venue.status === 'pending' && (
                  <div className="venue-form-actions">
                    <button className="button-primary" disabled={busyId === venue.id} onClick={() => void reviewVenue(venue, 'approved')}><Check size={14}/> Approve</button>
                    <button className="button-danger" disabled={busyId === venue.id} onClick={() => void reviewVenue(venue, 'rejected')}><X size={14}/> Reject</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="content-card">
        <div className="card-heading">
          <div><h2>User and role management</h2><p className="muted-note">Only administrators can change account roles. Your own account is locked here.</p></div>
        </div>
        {loading ? <div className="empty-panel">Loading accounts…</div> : profiles.length === 0 ? <div className="empty-panel">No accounts found.</div> : (
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead><tr><th>Name</th><th>Email</th><th>Requested account</th><th>Current role</th><th>Change access</th></tr></thead>
              <tbody>
                {profiles.map(profile => (
                  <tr key={profile.id}>
                    <td>{profile.full_name}</td>
                    <td>{profile.email}</td>
                    <td>{profile.requested_role === 'venue_manager' ? <span className="status-tag">Venue request</span> : profile.requested_role === 'admin' ? <span className="status-tag">Admin request</span> : profile.requested_role === 'coach' ? <span className="status-tag">Coach application</span> : <span className="muted-note">Player</span>}</td>
                    <td><span className="status-tag">{profile.role.replace('_', ' ')}</span></td>
                    <td>
                      {profile.role === 'admin' ? <span className="muted-note">Administrator</span> : profile.requested_role === 'venue_manager' && profile.role !== 'venue_manager' ? <button className="button-primary" disabled={busyId === profile.id} onClick={() => void changeRole(profile, 'venue_manager')}>Verify manager</button> : profile.requested_role === 'coach' && profile.role !== 'coach' ? <button className="button-primary" disabled={busyId === profile.id} onClick={() => void changeRole(profile, 'coach')}>Approve coach</button> : (
                        <select aria-label={`Role for ${profile.full_name}`} value={profile.role} disabled={busyId === profile.id || profile.id === user?.id} onChange={event => void changeRole(profile, event.target.value as ManagedRole)}>
                          <option value="player">Player</option><option value="venue_manager">Venue manager</option><option value="coach">Coach</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
