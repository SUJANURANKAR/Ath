import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Building2, ShieldCheck, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'

type PortalRole = 'admin' | 'venue_manager' | 'player'

const portalConfig: Record<PortalRole, { title: string; eyebrow: string; subtitle: string; roleLabel: string; home: string }> = {
  admin: {
    title: 'Admin sign in',
    eyebrow: 'PLATFORM ADMINISTRATION',
    subtitle: 'Manage AthletiQ accounts and platform access.',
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

const portals: { role: PortalRole; label: string; path: string; icon: typeof Users }[] = [
  { role: 'player', label: 'Player', path: '/player/login', icon: Users },
  { role: 'venue_manager', label: 'Venue', path: '/venue/login', icon: Building2 },
  { role: 'admin', label: 'Admin', path: '/admin/login', icon: ShieldCheck },
]

export default function RoleLoginPage() {
  const location = useLocation()
  const portal = location.pathname.split('/')[1]
  const role: PortalRole = portal === 'admin' ? 'admin' : portal === 'venue' ? 'venue_manager' : 'player'
  const config = portalConfig[role]
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetMessage, setResetMessage] = useState('')
  const [currentRole, setCurrentRole] = useState<string | null>(null)
  const [checkingRole, setCheckingRole] = useState(false)
  const navigate = useNavigate()
  const { user } = useAuth()

  useEffect(() => {
    let active = true
    async function resolveSignedInRole() {
      if (!user || !supabase) {
        setCurrentRole(null)
        setCheckingRole(false)
        return
      }
      setCheckingRole(true)
      const { data, error: roleError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()
      if (!active) return
      setCurrentRole(roleError ? null : data?.role ?? null)
      setCheckingRole(false)
    }
    void resolveSignedInRole()
    return () => { active = false }
  }, [user])

  if (user && checkingRole) return <div className="app-loading">Verifying account permissions…</div>
  if (user && currentRole) {
    const destination = currentRole === 'coach' ? '/coach'
      : currentRole === 'admin' ? '/admin'
      : currentRole === 'venue_manager' ? '/venue' : '/'
    return <Navigate to={destination} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured. Add your project URL and anon key to .env.local.')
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
      if (profile.role !== role && !(role === 'player' && profile.role === 'coach')) {
        await supabase.auth.signOut()
        throw new Error(`This account is not registered as a ${config.roleLabel.toLowerCase()}. Use the correct login option.`)
      }

      navigate(profile.role === 'coach' ? '/coach' : config.home, { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to log in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleForgotPassword() {
    if (!supabase || !email.trim()) { setError('Enter your account email address first.'); return }
    setBusy(true); setError(''); setResetMessage('')
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` })
      if (resetError) throw resetError
      setResetMessage('Password reset email sent. Open the newest email to choose a new password.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to send reset email.') }
    finally { setBusy(false) }
  }

  return (
    <div className="auth-card">
      <div className="auth-eyebrow">{config.eyebrow}</div>
      <h2>{config.title}</h2>
      <p className="auth-subtitle">{config.subtitle}</p>

      <div className="login-portal-switch" aria-label="Choose sign-in portal">
        {portals.map(item => {
          const Icon = item.icon
          return <Link key={item.role} to={item.path} className={item.role === role ? 'login-portal-option active' : 'login-portal-option'} aria-current={item.role === role ? 'page' : undefined}>
            <Icon size={15} />{item.label}
          </Link>
        })}
      </div>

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
        <button type="button" className="auth-forgot-link" onClick={() => void handleForgotPassword()} disabled={busy}>Forgot password?</button>
        {resetMessage && <p className="form-success" role="status">{resetMessage}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button-primary" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : `Sign in as ${config.roleLabel}`}
        </button>
      </form>

      {role === 'admin' ? (
        <p className="auth-switch">Admin accounts are created or promoted by an existing trusted administrator.</p>
      ) : (
        <p className="auth-switch">New to AthletiQ? <Link to="/signup">Create a player, coach or venue account</Link></p>
      )}
    </div>
  )
}
