import { useEffect, useState } from 'react'
import { CalendarDays, MapPin, Trophy, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { getDashboardSummary, type DashboardSummary } from '../../services/dashboardService'

export default function DashboardPage() {
  const { user } = useAuth()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    let active = true
    setLoading(true)
    getDashboardSummary(user.id)
      .then((data) => { if (active) setSummary(data) })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load dashboard.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user])

  const cards = [
    { label: 'My teams', value: summary?.teamCount ?? 0, icon: Users },
    { label: 'Upcoming matches', value: summary?.upcomingMatchCount ?? 0, icon: CalendarDays },
    { label: 'Active tournaments', value: summary?.activeTournamentCount ?? 0, icon: Trophy },
    { label: 'Win rate', value: summary?.winRate === null || summary?.winRate === undefined ? '—' : `${summary.winRate}%`, icon: Trophy },
  ]

  return <>
    <section className="page-heading">
      <div><div className="eyebrow">YOUR SPORTS HUB</div><h1>Welcome back, {user?.user_metadata?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'Athlete'}</h1><p>Here’s what’s happening in your sports community today.</p></div>
      <Link className="button-primary" to="/matches">Explore matches</Link>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}
    <section className="stats-grid">
      {cards.map(({ label, value, icon: Icon }) => <article className="stat-card" key={label}><span className="stat-icon"><Icon size={19}/></span><small>{label}</small><strong>{loading ? '…' : value}</strong></article>)}
    </section>
    <section className="dashboard-columns">
      <article className="content-card"><div className="card-heading"><div><h2>Upcoming matches</h2><p>Your next games and fixtures</p></div><Link to="/matches">View all</Link></div>
        {loading ? <div className="empty-panel">Loading fixtures…</div> : summary?.upcomingMatches.length ? summary.upcomingMatches.map((match) => <div className="match-item" key={match.id}><div><b>{match.match_title}</b><small>{new Date(match.scheduled_at).toLocaleString()}</small></div><span className="status-tag">{match.status}</span></div>) : <div className="empty-panel"><CalendarDays/><b>No upcoming matches yet</b><span>Scheduled fixtures will appear here.</span></div>}
      </article>
      <article className="content-card"><div className="card-heading"><div><h2>Quick actions</h2><p>Make your next move</p></div></div><div className="quick-links"><Link to="/teams"><Users/> Find a team</Link><Link to="/tournaments"><Trophy/> Browse tournaments</Link><Link to="/venues"><MapPin/> Explore venues</Link></div></article>
    </section>
    <section className="content-card community-preview"><h2>Community feed</h2><p>Community conversations will appear here. <Link to="/community">Visit community</Link></p></section>
  </>
}
