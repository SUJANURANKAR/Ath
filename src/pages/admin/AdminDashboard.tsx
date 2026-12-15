import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, Users, Building2, RefreshCw } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import type { Profile } from '../../types/database'

type ManagedRole = 'player' | 'venue_manager'

export default function AdminDashboard() {
  const { user, signOut } = useAuth()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadProfiles = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    setError('')
    const { data, error: queryError } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
    if (queryError) setError(queryError.message)
    else setProfiles((data ?? []) as Profile[])
    setLoading(false)
  }, [])

  useEffect(() => { void loadProfiles() }, [loadProfiles])

  async function changeRole(profile: Profile, role: ManagedRole) {
    if (!supabase || profile.id === user?.id) return
    setBusyId(profile.id)
    setMessage('')
    setError('')
    const { error: updateError } = await supabase.from('profiles').update({ role }).eq('id', profile.id)
    if (updateError) setError(updateError.message)
    else {
      setMessage(`${profile.full_name} is now ${role === 'venue_manager' ? 'a venue manager' : 'a player'}.`)
      await loadProfiles()
    }
    setBusyId(null)
  }

  const venueManagers = profiles.filter(profile => profile.role === 'venue_manager').length
  const players = profiles.filter(profile => profile.role === 'player').length

  return (
    <div className="page-container portal-page">
      <div className="page-heading">
        <div><div className="eyebrow">PLATFORM CONTROL</div><h1>Admin dashboard</h1><p>Manage AthletiQ accounts and platform access.</p></div>
        <button className="button-secondary" onClick={() => void signOut()}>Sign out</button>
      </div>
      <div className="stats-grid">
        <article className="stat-card"><span className="stat-icon"><Users size={18}/></span><small>Total accounts</small><strong>{profiles.length}</strong></article>
        <article className="stat-card"><span className="stat-icon"><Users size={18}/></span><small>Players</small><strong>{players}</strong></article>
        <article className="stat-card"><span className="stat-icon"><Building2 size={18}/></span><small>Venue managers</small><strong>{venueManagers}</strong></article>
        <article className="stat-card"><span className="stat-icon"><ShieldCheck size={18}/></span><small>Your access</small><strong>Admin</strong></article>
      </div>
      <section className="content-card">
        <div className="card-heading"><div><h2>User and role management</h2><p className="muted-note">Only administrators can change account roles. Your own account is locked here.</p></div><button className="button-secondary" onClick={() => void loadProfiles()}><RefreshCw size={14}/> Refresh</button></div>
        {message && <p className="form-success" role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading ? <div className="empty-panel">Loading accounts…</div> : profiles.length === 0 ? <div className="empty-panel">No accounts found.</div> : (
          <div className="portal-table-wrap"><table className="portal-table"><thead><tr><th>Name</th><th>Email</th><th>Requested account</th><th>Current role</th><th>Change access</th></tr></thead><tbody>
            {profiles.map(profile => <tr key={profile.id}><td>{profile.full_name}</td><td>{profile.email}</td><td>{profile.requested_role === 'venue_manager' ? <span className="status-tag">Venue request</span> : profile.requested_role === 'admin' ? <span className="status-tag">Admin request</span> : <span className="muted-note">Player</span>}</td><td><span className="status-tag">{profile.role.replace('_', ' ')}</span></td><td>
              {profile.role === 'admin' ? <span className="muted-note">Administrator</span> : <select aria-label={`Role for ${profile.full_name}`} value={profile.role} disabled={busyId === profile.id || profile.id === user?.id} onChange={event => void changeRole(profile, event.target.value as ManagedRole)}>
                <option value="player">Player</option><option value="venue_manager">Venue manager</option>
              </select>}
            </td></tr>)}
          </tbody></table></div>
        )}
      </section>
    </div>
  )
}
