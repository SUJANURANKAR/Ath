import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, Clock3, Plus, Users, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { listSports } from '../../services/sportsService'
import { createTeam, leaveTeam, listTeams, requestToJoinTeam, listCaptainJoinRequests, reviewTeamJoinRequest, type TeamWithSport, type TeamJoinRequest } from '../../services/teamsService'
import type { Sport } from '../../types/database'

export default function TeamsPage() {
  const { user } = useAuth()
  const [teams, setTeams] = useState<TeamWithSport[]>([])
  const [sports, setSports] = useState<Sport[]>([])
  const [requests, setRequests] = useState<TeamJoinRequest[]>([])
  const [teamName, setTeamName] = useState('')
  const [sportId, setSportId] = useState('')
  const [maxMembers, setMaxMembers] = useState(10)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    if (!user) return
    const [teamRows, sportRows] = await Promise.all([listTeams(user.id), listSports()])
    setTeams(teamRows); setSports(sportRows)
    const captainTeamIds = teamRows.filter(t => t.captain_id === user.id).map(t => t.id)
    setRequests(await listCaptainJoinRequests(captainTeamIds))
    if (!sportId && sportRows.length) setSportId(sportRows[0].id)
  }, [user, sportId])

  useEffect(() => {
    let active = true
    refresh().catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load teams.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !sportId) return
    setBusy(true); setError('')
    try {
      await createTeam({ team_name: teamName, sport_id: sportId, captain_id: user.id, max_members: maxMembers })
      setTeamName(''); setShowForm(false); await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create team.') }
    finally { setBusy(false) }
  }

  async function handleRequest(team: TeamWithSport) {
    if (!user) return
    setBusy(true); setError('')
    try { await requestToJoinTeam(team.id, user.id); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to request membership.') }
    finally { setBusy(false) }
  }

  async function handleReview(request: TeamJoinRequest, approve: boolean) {
    setBusy(true); setError('')
    try { await reviewTeamJoinRequest(request.id, approve); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to review request.') }
    finally { setBusy(false) }
  }

  async function handleLeave(team: TeamWithSport) {
    if (!user) return
    if (!window.confirm(`Leave ${team.team_name}?`)) return
    setBusy(true); setError('')
    try { await leaveTeam(team.id, user.id); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to leave team.') }
    finally { setBusy(false) }
  }

  const myTeams = teams.filter(team => team.is_member)
  return <>
    <section className="page-heading"><div><div className="eyebrow">FIND YOUR SQUAD</div><h1>Teams</h1><p>Discover teams, request to join, and meet your teammates.</p></div><button className="button-primary" onClick={() => setShowForm(v => !v)}><Plus size={16}/> Create team</button></section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {showForm && <form className="content-card auth-form team-create-form" onSubmit={handleCreate}>
      <h2>Create a team</h2>
      <label>Team name<input value={teamName} onChange={e => setTeamName(e.target.value)} required maxLength={80} placeholder="e.g. Thunder FC"/></label>
      <label>Sport<select value={sportId} onChange={e => setSportId(e.target.value)} required><option value="" disabled>Select a sport</option>{sports.map(s => <option key={s.id} value={s.id}>{s.sport_name}</option>)}</select></label>
      <label>Maximum team members<input type="number" min={2} max={100} value={maxMembers} onChange={e => setMaxMembers(Number(e.target.value))} required/><small>Includes the team captain.</small></label>
      <button className="button-primary" disabled={busy || !sports.length}>{busy ? 'Saving…' : 'Create team'}</button>
    </form>}

    {myTeams.length > 0 && <section className="content-card" style={{padding:20,marginBottom:20}}>
      <h2>Your teams and teammates</h2>
      <div className="team-grid">{myTeams.map(team => <article className="team-card" key={team.id}>
        <div className="team-card-sport">{team.sport_name}</div><h3>{team.team_name}</h3>
        <p>{team.member_count} / {team.max_members} members</p>
        <b>Roster</b>
        <ul>{team.teammates.map(member => <li key={member.id}>{member.full_name}{member.member_role === 'captain' ? ' · Captain' : ''}</li>)}</ul>
        {team.captain_id !== user?.id && <button className="button-secondary" disabled={busy} onClick={() => void handleLeave(team)}>Leave team</button>}
      </article>)}</div>
    </section>}

    {requests.length > 0 && <section className="content-card" style={{padding:20,marginBottom:20}}>
      <h2>Team join requests</h2><p>Only you, as captain, can approve or reject these requests.</p>
      {requests.map(request => <div key={request.id} className="booking-slot" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
        <span><b>{request.player_name}</b><small> Requested {new Date(request.requested_at).toLocaleDateString()}</small></span>
        <span style={{display:'flex',gap:8}}><button className="button-primary" disabled={busy} onClick={() => void handleReview(request,true)}><Check size={14}/> Approve</button><button className="button-secondary" disabled={busy} onClick={() => void handleReview(request,false)}><X size={14}/> Reject</button></span>
      </div>)}
    </section>}

    {loading ? <div className="content-card empty-panel">Loading teams…</div> : teams.length ? <section className="team-grid">{teams.map(team => {
      const isCaptain = team.captain_id === user?.id
      const full = team.member_count >= team.max_members
      return <article className="content-card team-card" key={team.id}>
        <div className="team-card-icon"><Users/></div><div className="team-card-sport">{team.sport_name}</div>
        <h2>{team.team_name}</h2><p>{team.member_count} / {team.max_members} members</p>
        <ul>{team.teammates.slice(0,4).map(member => <li key={member.id}>{member.full_name}{member.member_role === 'captain' ? ' · Captain' : ''}</li>)}</ul>
        {isCaptain ? <span className="button-secondary">Team captain</span> : team.is_member ? <button className="button-secondary" disabled={busy} onClick={() => void handleLeave(team)}>Leave team</button> : team.pending_request ? <span className="button-secondary"><Clock3 size={14}/> Request pending</span> : <button className="button-primary" disabled={busy || full} onClick={() => void handleRequest(team)}>{full ? 'Team full' : 'Request to join'}</button>}
      </article>
    })}</section> : <div className="content-card empty-panel"><Users/><b>No teams found</b><span>Create a team or check back later.</span></div>}
  </>
}
