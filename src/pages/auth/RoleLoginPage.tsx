import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'

type PortalRole = 'admin' | 'venue_manager' | 'player'

const portalConfig: Record<PortalRole, { title: string; eyebrow: string; subtitle: string; roleLabel: string; home: string }> = {
  admin: {
    title: 'Admin sign in',
    eyebrow: 'PLATFORM ADMINISTRATION',
    subtitle: 'Manage the AthletiQ community and platform.',
    roleLabel: 'Administrator',
    home: '/admin',
  },
  venue_manager: {
    title: 'Venue manager sign in',
    eyebrow: 'VENUE MANAGEMENT',
    subtitle: 'Manage your sports facilities, courts and bookings.',
    roleLabel: 'Venue manager',
    home: '/venue',
  },
  player: {
    title: 'Player sign in',
    eyebrow: 'WELCOME BACK, PLAYER',
    subtitle: 'Find games, join teams and connect with your community.',
    roleLabel: 'Player',
    home: '/',
  },
}

export default function RoleLoginPage() {
  const { portal } = useParams<{ portal: string }>()
  const role: PortalRole = portal === 'admin' ? 'admin' : portal === 'venue' ? 'venue_manager' : 'player'
  const config = portalConfig[role]
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const { user } = useAuth()

  if (user) return <Navigate to={config.home} replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured. Add your project URL and publishable key to .env.local.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (signInError) throw signInError
      if (!data.user) throw new Error('Unable to identify this account.')

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single()

      if (profileError) throw new Error('Could not verify your account role. Ensure the role setup SQL has been run in Supabase.')
      if (profile.role !== role) {
        await supabase.auth.signOut()
        throw new Error(`This account is not registered as a ${config.roleLabel.toLowerCase()}. Use the correct login portal.`)
      }

      navigate(config.home, { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to log in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-eyebrow">{config.eyebrow}</div>
      <h2>{config.title}</h2>
      <p className="auth-subtitle">{config.subtitle}</p>
      <form onSubmit={handleSubmit} className="auth-form">
        <label htmlFor={`${portal}-email`}>
          Email address
          <input id={`${portal}-email`} type="email" autoComplete="username" value={email}
            onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
        </label>
        <label htmlFor={`${portal}-password`}>
          Password
          <input id={`${portal}-password`} type="password" autoComplete="current-password" value={password}
            onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button-primary" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Log in'}
        </button>
      </form>
      {role === 'player' ? (
        <p className="auth-switch">New to AthletiQ? <Link to="/signup">Create a player account</Link></p>
      ) : (
        <p className="auth-switch"><Link to="/player/login">Player login</Link></p>
      )}
    </div>
  )
}
