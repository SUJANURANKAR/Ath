import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Award, Building2, ShieldCheck, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'

type AccountChoice = 'player' | 'venue_manager' | 'admin' | 'coach'

export default function SignupPage() {
  const [accountChoice, setAccountChoice] = useState<AccountChoice>('player')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setIsError(true)
      setMessage('Configure Supabase credentials in .env.local.')
      return
    }
    setBusy(true)
    setMessage('')
    setIsError(false)
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim(), requested_role: accountChoice } },
    })
    setBusy(false)
    if (error) {
      setIsError(true)
      setMessage(error.message)
    } else {
      const successMessages: Record<AccountChoice, string> = {
        player: 'Player account created. Check your email if confirmation is enabled.',
        venue_manager: 'Account created. Your venue manager request is awaiting administrator approval. Your actual account role remains player until approved.',
        admin: 'Account created. Your administrator access request is awaiting review by an existing trusted administrator. Your actual account role remains player until approved.',
        coach: 'Player account created. Your coach application is recorded and requires administrator approval. Use the same Player login.',
      }
      setMessage(successMessages[accountChoice])
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-eyebrow">JOIN THE COMMUNITY</div>
      <h2>Create your account</h2>
      <p className="auth-subtitle">Choose how you want to use AthletiQ.</p>
      <form onSubmit={submit} className="auth-form">
        <fieldset className="account-choice-group">
          <legend>I want to join as</legend>
          <div className="account-choice-options">
            <button type="button" className={accountChoice === 'player' ? 'account-choice selected' : 'account-choice'}
              aria-pressed={accountChoice === 'player'} onClick={() => setAccountChoice('player')}>
              <Users size={20} />
              <span><b>Player</b><small>Find teams, play matches and join tournaments.</small></span>
            </button>
            <button type="button" className={accountChoice === 'venue_manager' ? 'account-choice selected' : 'account-choice'}
              aria-pressed={accountChoice === 'venue_manager'} onClick={() => setAccountChoice('venue_manager')}>
              <Building2 size={20} />
              <span><b>Venue</b><small>List and manage your sports facilities.</small></span>
            </button>
            <button type="button" className={accountChoice === 'coach' ? 'account-choice selected' : 'account-choice'} aria-pressed={accountChoice === 'coach'} onClick={() => setAccountChoice('coach')}>
              <Award size={20} />
              <span><b>Coach</b><small>Apply to offer sports coaching through AthletiQ.</small></span>
            </button>
            <button type="button" className={accountChoice === 'admin' ? 'account-choice selected' : 'account-choice'}
              aria-pressed={accountChoice === 'admin'} onClick={() => setAccountChoice('admin')}>
              <ShieldCheck size={20} />
              <span><b>Admin</b><small>Request platform administrator access.</small></span>
            </button>
          </div>
          {accountChoice !== 'player' && <p className="account-choice-note">{accountChoice === 'venue_manager'
            ? 'Venue manager access requires administrator approval. Choosing Venue submits a request; it does not grant elevated permissions.'
            : accountChoice === 'coach' ? 'Coach applications are reviewed by an administrator. Approval activates the Coach workspace on your existing Player login.' : 'Admin access is restricted. This submits an access request only; an existing trusted administrator must approve and assign the admin role.'}</p>}
        </fieldset>
        <label>Full name<input value={name} onChange={event => setName(event.target.value)} required placeholder="Your name" autoComplete="name" /></label>
        <label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} required placeholder="you@example.com" autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={6} placeholder="At least 6 characters" autoComplete="new-password" /></label>
        {message && <p className={isError ? 'form-error' : 'form-success'} role={isError ? 'alert' : 'status'}>{message}</p>}
        <button className="button-primary" type="submit" disabled={busy}>{busy ? 'Creating account…' : accountChoice === 'player' ? 'Create player account' : accountChoice === 'venue_manager' ? 'Request venue account' : accountChoice === 'coach' ? 'Apply as coach' : 'Request admin access'}</button>
      </form>
      <p className="auth-switch">Already registered? <Link to="/player/login">Log in</Link></p>
    </div>
  )
}
