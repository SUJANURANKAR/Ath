import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../context/AuthContext'
import { getProfile, updateProfile, type ProfileUpdate } from '../../services/profileService'
import type { Profile } from '../../types/database'

const initialValues: ProfileUpdate = { full_name: '', phone: null, avatar_url: null, city: null, bio: null, skill_level: 'beginner' }

export default function ProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [form, setForm] = useState<ProfileUpdate>(initialValues)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (!user) return
    let active = true
    getProfile(user.id).then((data) => {
      if (!active) return
      setProfile(data)
      setForm({ full_name:data.full_name, phone:data.phone, avatar_url:data.avatar_url, city:data.city, bio:data.bio, skill_level:data.skill_level })
    }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load profile.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setSaving(true); setError(''); setSuccess('')
    try {
      const updated = await updateProfile(user.id, form)
      setProfile(updated); setSuccess('Profile updated successfully.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save profile.') }
    finally { setSaving(false) }
  }

  function updateField<K extends keyof ProfileUpdate>(key: K, value: ProfileUpdate[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  if (loading) return <div className="content-card empty-panel">Loading your profile…</div>

  return <section className="profile-page">
    <div className="page-heading"><div><div className="eyebrow">YOUR PLAYER ACCOUNT</div><h1>Profile</h1><p>Manage your player details and preferences.</p></div></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {success && <p className="form-success" role="status">{success}</p>}
    <form className="content-card profile-form auth-form" onSubmit={handleSubmit}>
      <div className="profile-form-heading"><span className="profile-avatar">{form.full_name.trim().slice(0,1).toUpperCase() || 'A'}</span><div><h2>{form.full_name || 'Your profile'}</h2><p>{profile?.email ?? user?.email}</p></div></div>
      <label>Full name<input required maxLength={100} value={form.full_name} onChange={(e) => updateField('full_name',e.target.value)}/></label>
      <label>Phone<input type="tel" value={form.phone ?? ''} onChange={(e) => updateField('phone',e.target.value || null)}/></label>
      <label>City<input value={form.city ?? ''} onChange={(e) => updateField('city',e.target.value || null)}/></label>
      <label>Avatar URL<input type="url" value={form.avatar_url ?? ''} onChange={(e) => updateField('avatar_url',e.target.value || null)}/></label>
      <label>Bio<textarea rows={4} maxLength={500} value={form.bio ?? ''} onChange={(e) => updateField('bio',e.target.value || null)}/></label>
      <label>Skill level<select value={form.skill_level} onChange={(e) => updateField('skill_level',e.target.value as ProfileUpdate['skill_level'])}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="professional">Professional</option></select></label>
      <button className="button-primary" disabled={saving}>{saving?'Saving…':'Save changes'}</button>
    </form>
  </section>
}
