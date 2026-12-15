import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Plus, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { listSports } from '../../services/sportsService'
import { createTeam, joinTeam, leaveTeam, listTeams, type TeamWithSport } from '../../services/teamsService'
import type { Sport } from '../../types/database'

export default function TeamsPage() {
  const { user } = useAuth()
  const [teams, setTeams] = useState<TeamWithSport[]>([])
  const [sports, setSports] = useState<Sport[]>([])
  const [teamName, setTeamName] = useState('')
  const [sportId, setSportId] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    if (!user) return
    const [teamRows, sportRows] = await Promise.all([listTeams(user.id), listSports()])
    setTeams(teamRows)
    setSports(sportRows)
    if (!sportId && sportRows.length) setSportId(sportRows[0].id)
  }, [user, sportId])

  useEffect(() => {
    let active = true
    Promise.all([listTeams(user?.id), listSports()])
      .then(([teamRows, sportRows]) => {
        if (!active) return
        setTeams(teamRows); setSports(sportRows)
        if (sportRows.length) setSportId((current) => current || sportRows[0].id)
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load teams.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !sportId) return
    setBusy(true); setError('')
    try {
      await createTeam({ team_name: teamName, sport_id: sportId, captain_id: user.id })
      setTeamName(''); setShowForm(false); await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create team.') }
    finally { setBusy(false) }
  }

  async function handleMembership(team: TeamWithSport) {
    if (!user) return
    setBusy(true); setError('')
    try {
      if (team.is_member) await leaveTeam(team.id, user.id)
      else await joinTeam(team.id, user.id)
      await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update membership.') }
    finally { setBusy(false) }
  }

  return <>
    <section className="page-heading"><div><div className="eyebrow">FIND YOUR SQUAD</div><h1>Teams</h1><p>Discover teams, manage rosters and meet your teammates.</p></div><button className="button-primary" onClick={() => setShowForm((value) => !value)}><Plus size={16}/> Create team</button></section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {showForm && <form className="content-card auth-form team-create-form" onSubmit={handleCreate}><h2>Create a team</h2><label>Team name<input value={teamName} onChange={(event) => setTeamName(event.target.value)} required maxLength={80} placeholder="e.g. Thunder FC"/></label><label>Sport<select value={sportId} onChange={(event) => setSportId(event.target.value)} required><option value="" disabled>Select a sport</option>{sports.map((sport) => <option key={sport.id} value={sport.id}>{sport.sport_name}</option>)}</select></label><button className="button-primary" disabled={busy || !sports.length}>{busy ? 'Saving…' : 'Create team'}</button></form>}
    {loading ? <div className="content-card empty-panel">Loading teams…</div> : teams.length ? <section className="team-grid">{teams.map((team) => <article className="content-card team-card" key={team.id}><div className="team-card-icon"><Users/></div><div className="team-card-sport">{team.sport_name}</div><h2>{team.team_name}</h2><p>{team.member_count} {team.member_count === 1 ? 'member' : 'members'}</p><button className={team.is_member ? 'button-secondary' : 'button-primary'} disabled={busy || team.captain_id === user?.id} onClick={() => void handleMembership(team)}>{team.captain_id === user?.id ? 'Team captain' : team.is_member ? 'Leave team' : 'Join team'}</button></article>)}</section> : <div className="content-card empty-panel"><Users/><b>No teams found</b><span>Create a team or check back later.</span></div>}
  </>
}
