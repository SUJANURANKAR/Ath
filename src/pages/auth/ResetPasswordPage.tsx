import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) { setError('Supabase is not configured.'); return }
    if (password.length < 8) { setError('Use at least 8 characters for your new password.'); return }
    if (password !== confirmPassword) { setError('The passwords do not match.'); return }
    setBusy(true); setError(''); setMessage('')
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError
      setMessage('Your password has been changed successfully.')
      window.setTimeout(() => navigate('/admin/login', { replace: true }), 1800)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The reset link may have expired. Request a new one.')
    } finally { setBusy(false) }
  }

  return <div className="auth-card">
    <div className="auth-eyebrow">ACCOUNT SECURITY</div>
    <h2>Choose a new password</h2>
    <p className="auth-subtitle">Enter and confirm your new AthletiQ password.</p>
    <form className="auth-form" onSubmit={submit}>
      <label>New password<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required /></label>
      <label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="form-success" role="status">{message}</p>}
      <button className="button-primary" type="submit" disabled={busy}>{busy ? 'Updating password…' : 'Update password'}</button>
    </form>
    <p className="auth-switch"><Link to="/admin/login">Back to admin sign in</Link></p>
  </div>
}
