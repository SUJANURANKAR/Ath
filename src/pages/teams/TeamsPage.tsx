import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, Clock3, Crown, MapPin, Plus, Search, Shield, ShieldCheck, Swords, Users, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { listSports } from '../../services/sportsService'
import { assignViceCaptain, createTeam, leaveTeam, listTeams, requestToJoinTeam, listCaptainJoinRequests, reviewTeamJoinRequest, type TeamWithSport, type TeamJoinRequest } from '../../services/teamsService'
import type { Sport } from '../../types/database'

type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'master'
const skillLevels: SkillLevel[] = ['beginner', 'intermediate', 'advanced', 'master']
const skillDescriptions: Record<SkillLevel, string> = {
  beginner: 'New players and casual squads',
  intermediate: 'Regular players building consistency',
  advanced: 'Competitive and experienced players',
  master: 'Elite squads and top-level competition',
}

export default function TeamsPage() {
  const { user } = useAuth()
  const [teams, setTeams] = useState<TeamWithSport[]>([])
  const [sports, setSports] = useState<Sport[]>([])
  const [requests, setRequests] = useState<TeamJoinRequest[]>([])
  const [teamName, setTeamName] = useState('')
  const [sportId, setSportId] = useState('')
  const [maxMembers, setMaxMembers] = useState(10)
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('beginner')
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [sportFilter, setSportFilter] = useState('all')
  const [levelFilter, setLevelFilter] = useState('all')
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const refresh = useCallback(async () => {
    if (!user) return

    const teamRows = await listTeams(user.id)
    setTeams(teamRows)
    const captainTeamIds = teamRows.filter(t => t.captain_id === user.id).map(t => t.id)
    setRequests(await listCaptainJoinRequests(captainTeamIds))
  }, [user])

  useEffect(() => {
    let active = true
    listSports()
      .then(rows => {
        if (!active) return
        setSports(rows)
        setSportId(current => current || rows[0]?.id || '')
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? `Unable to load sports: ${cause.message}` : 'Unable to load sports.')
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    if (!user) {
      setLoading(false)
      return () => { active = false }
    }
    refresh().catch((cause: unknown) => { if (active) setError(cause instanceof Error ? `Unable to load teams: ${cause.message}` : 'Unable to load teams.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh, user])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !sportId) return
    setBusy(true); setError(''); setSuccess('')
    try {
      await createTeam({ team_name: teamName, sport_id: sportId, captain_id: user.id, max_members: maxMembers, skill_level: skillLevel })
      setTeamName(''); setShowForm(false); setSuccess('Your team has been created. You are its captain.')
      try {
        await refresh()
      } catch (refreshCause) {
        const detail = refreshCause instanceof Error ? refreshCause.message : 'Unknown refresh error.'
        setError(`Team created successfully, but the team directory could not refresh: ${detail}`)
      }
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : 'Unknown database error.'
      setError(`Unable to create team: ${detail}`)
    }
    finally { setBusy(false) }
  }

  async function handleRequest(team: TeamWithSport) {
    if (!user) return
    setBusy(true); setError(''); setSuccess('')
    try { await requestToJoinTeam(team.id, user.id); setSuccess('Join request sent to the team captain.'); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to request membership.') }
    finally { setBusy(false) }
  }

  async function handleReview(request: TeamJoinRequest, approve: boolean) {
    setBusy(true); setError(''); setSuccess('')
    try { await reviewTeamJoinRequest(request.id, approve); setSuccess(approve ? 'Player added to your team.' : 'Join request declined.'); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to review request.') }
    finally { setBusy(false) }
  }

  async function handleLeave(team: TeamWithSport) {
    if (!user || !window.confirm(`Leave ${team.team_name}?`)) return
    setBusy(true); setError('')
    try { await leaveTeam(team.id, user.id); setSuccess(`You left ${team.team_name}.`); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to leave team.') }
    finally { setBusy(false) }
  }

  async function handleViceCaptain(team: TeamWithSport, playerId: string) {
    setBusy(true); setError('')
    try { await assignViceCaptain(team.id, playerId); setSuccess('Vice captain updated.'); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to assign vice captain.') }
    finally { setBusy(false) }
  }

  const myTeams = teams.filter(team => team.is_member)
  const visibleTeams = useMemo(() => teams.filter(team => {
    const matchesSport = sportFilter === 'all' || team.sport_id === sportFilter
    const matchesLevel = levelFilter === 'all' || team.skill_level === levelFilter
    const q = search.trim().toLowerCase()
    const matchesSearch = !q || team.team_name.toLowerCase().includes(q) || team.sport_name.toLowerCase().includes(q) || team.teammates.some(m => m.full_name.toLowerCase().includes(q))
    return matchesSport && matchesLevel && matchesSearch
  }), [teams, sportFilter, levelFilter, search])

  return <>
    <section className="page-heading teams-page-heading">
      <div><div className="eyebrow">FIND YOUR SQUAD</div><h1>Team Finder</h1><p>Discover squads by sport and skill. Check their roster and request to join.</p></div>
      <button className="button-primary" onClick={() => setShowForm(v => !v)}><Plus size={16}/> Create team</button>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {success && <p className="form-success" role="status">{success}</p>}

    {showForm && <form className="content-card auth-form team-create-form team-create-panel" onSubmit={handleCreate}>
      <div className="team-form-title"><span className="team-form-emblem"><Swords size={20}/></span><div><h2>Create your team</h2><p>Build your squad and choose the level that best describes it.</p></div></div>
      <label>Team name<input value={teamName} onChange={e => setTeamName(e.target.value)} required maxLength={80} placeholder="e.g. Thunder FC"/></label>
      <div className="form-two-columns">
        <label>Sport<select value={sportId} onChange={e => setSportId(e.target.value)} required><option value="" disabled>Select a sport</option>{sports.map(s => <option key={s.id} value={s.id}>{s.sport_name}</option>)}</select></label>
        <label>Maximum members<input type="number" min={2} max={100} value={maxMembers} onChange={e => setMaxMembers(Number(e.target.value))} required/><small>Includes captain.</small></label>
      </div>
      <fieldset className="team-level-picker"><legend>Team level</legend><div className="team-level-options">{skillLevels.map(level => <button type="button" key={level} className={skillLevel === level ? 'team-level-option selected' : 'team-level-option'} onClick={() => setSkillLevel(level)}><b>{level}</b><small>{skillDescriptions[level]}</small></button>)}</div></fieldset>
      <div className="team-form-actions"><button type="button" className="button-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="button-primary" disabled={busy || !sports.length}>{busy ? 'Creating…' : 'Create team'}</button></div>
    </form>}

    {requests.length > 0 && <section className="content-card team-requests-panel">
      <div className="team-section-heading"><div><h2>Join requests</h2><p>Review players asking to join your teams.</p></div><span className="team-count-pill">{requests.length} pending</span></div>
      {requests.map(request => <div key={request.id} className="team-request-row"><span className="team-member-avatar">{request.player_name.slice(0,1).toUpperCase()}</span><div className="team-request-person"><b>{request.player_name}</b><small>Requested {new Date(request.requested_at).toLocaleDateString('en-IN')}</small></div><div className="team-request-actions"><button className="button-primary" disabled={busy} onClick={() => void handleReview(request,true)}><Check size={14}/> Accept</button><button className="button-secondary" disabled={busy} onClick={() => void handleReview(request,false)}><X size={14}/> Decline</button></div></div>)}
    </section>}

    {myTeams.length > 0 && <section className="my-teams-section">
      <div className="team-section-heading"><div><div className="eyebrow">YOUR SQUADS</div><h2>Your teams</h2><p>Open a team to see every teammate and their details.</p></div><span className="team-count-pill">{myTeams.length} joined</span></div>
      <div className="team-discovery-grid">{myTeams.map(team => <TeamCard key={team.id} team={team} userId={user?.id ?? ''} expanded={expandedTeam === team.id} busy={busy} onToggle={() => setExpandedTeam(v => v === team.id ? null : team.id)} onRequest={() => void handleRequest(team)} onLeave={() => void handleLeave(team)} onAssign={playerId => void handleViceCaptain(team, playerId)}/>)}</div>
    </section>}

    <section className="team-finder-section">
      <div className="team-section-heading"><div><div className="eyebrow">CLAN DIRECTORY</div><h2>Find a team</h2><p>{teams.length} squads across {new Set(teams.map(t => t.sport_id)).size} sports. Find the right fit for you.</p></div><span className="team-count-pill">{visibleTeams.length} results</span></div>
      <div className="team-filter-bar">
        <label className="team-search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search teams, sports or players…"/></label>
        <select aria-label="Filter by sport" value={sportFilter} onChange={e => setSportFilter(e.target.value)}><option value="all">All sports ({sports.length})</option>{sports.map(s => <option key={s.id} value={s.id}>{s.sport_name}</option>)}</select>
        <select aria-label="Filter by team level" value={levelFilter} onChange={e => setLevelFilter(e.target.value)}><option value="all">All levels</option>{skillLevels.map(l => <option key={l} value={l}>{l[0].toUpperCase()+l.slice(1)}</option>)}</select>
      </div>
      <div className="team-level-chips">{['all',...skillLevels].map(level => <button key={level} className={levelFilter === level ? 'team-level-chip active' : 'team-level-chip'} onClick={() => setLevelFilter(level)}>{level === 'all' ? 'All teams' : level[0].toUpperCase()+level.slice(1)}</button>)}</div>
      {loading ? <div className="content-card empty-panel">Loading teams…</div> : visibleTeams.length ? <div className="team-discovery-grid">{visibleTeams.map(team => <TeamCard key={team.id} team={team} userId={user?.id ?? ''} expanded={expandedTeam === team.id} busy={busy} onToggle={() => setExpandedTeam(v => v === team.id ? null : team.id)} onRequest={() => void handleRequest(team)} onLeave={() => void handleLeave(team)} onAssign={playerId => void handleViceCaptain(team, playerId)}/>)}</div> : <div className="content-card team-empty-state"><span><Users size={25}/></span><b>No teams match those filters</b><p>Try another sport, skill level or search term.</p><button className="button-secondary" onClick={() => {setSearch('');setSportFilter('all');setLevelFilter('all')}}>Clear filters</button></div>}
    </section>
  </>
}

function TeamCard({team,userId,expanded,busy,onToggle,onRequest,onLeave,onAssign}:{team:TeamWithSport;userId:string;expanded:boolean;busy:boolean;onToggle:()=>void;onRequest:()=>void;onLeave:()=>void;onAssign:(id:string)=>void}) {
  const isCaptain = team.captain_id === userId
  const isMember = team.is_member
  const full = team.member_count >= team.max_members
  const captain = team.teammates.find(m => m.member_role === 'captain')
  const level = team.skill_level ?? 'beginner'
  return <article className={expanded ? 'team-clan-card expanded' : 'team-clan-card'}>
    <div className="team-clan-banner"><span className="team-clan-crest"><Shield size={27}/></span><span className={`team-level-badge level-${level}`}>{level}</span></div>
    <div className="team-clan-body">
      <div className="team-clan-sport">{team.sport_name}</div><h3>{team.team_name}</h3>
      <p className="team-clan-description">{skillDescriptions[level as SkillLevel] ?? 'Community team'}</p>
      <div className="team-clan-stats"><span><Users size={14}/>{team.member_count}/{team.max_members} members</span><span><MapPin size={14}/>{captain?.city || 'Location not set'}</span></div>
      <div className="team-capacity"><span style={{width:`${Math.min(100,team.member_count/Math.max(team.max_members,1)*100)}%`}}/></div>
      <div className="team-captain-line"><span className="team-member-avatar">{(captain?.full_name ?? 'C').slice(0,1).toUpperCase()}</span><span><small>TEAM CAPTAIN</small><b>{captain?.full_name ?? 'Captain'}</b></span><Crown size={15}/></div>
      <div className="team-card-actions">
        {isCaptain ? <span className="team-own-label"><ShieldCheck size={14}/> You lead this team</span> : isMember ? <button className="button-secondary" disabled={busy} onClick={onLeave}>Leave team</button> : team.pending_request ? <span className="team-pending-label"><Clock3 size={14}/> Request pending</span> : <button className="button-primary" disabled={busy || full} onClick={onRequest}>{full ? 'Team full' : 'Request to join'}</button>}
        <button className="team-roster-toggle" onClick={onToggle}>{expanded ? 'Hide roster' : 'View team'} <Users size={14}/></button>
      </div>
      {expanded && <div className="team-roster">
        <div className="team-roster-heading"><b>Team members</b><span>{team.member_count} / {team.max_members}</span></div>
        {team.teammates.map(member => <div className="team-roster-member" key={member.id}>
          <span className="team-member-avatar">{member.full_name.slice(0,1).toUpperCase()}</span>
          <div className="team-roster-info"><b>{member.full_name}{member.id === userId ? ' (You)' : ''}</b><small>{member.city || 'Location not set'} · {member.skill_level}</small>{member.bio && <small className="team-member-bio">{member.bio}</small>}</div>
          <span className={`team-role-tag role-${member.member_role}`}>{member.member_role === 'captain' ? <><Crown size={12}/> Captain</> : member.member_role === 'vice_captain' ? <><ShieldCheck size={12}/> Vice captain</> : 'Player'}</span>
          {isCaptain && member.id !== userId && member.member_role !== 'vice_captain' && <button className="team-promote-button" disabled={busy} onClick={() => onAssign(member.id)} title="Make vice captain">Make vice</button>}
        </div>)}
        {!team.teammates.length && <p className="muted-note">Roster details are not available.</p>}
      </div>}
    </div>
  </article>
}
