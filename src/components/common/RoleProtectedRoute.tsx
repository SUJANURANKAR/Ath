import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'

type AppRole = 'admin' | 'venue_manager' | 'player'

export default function RoleProtectedRoute({ allowedRoles }: { allowedRoles: AppRole[] }) {
  const { user } = useAuth()
  const location = useLocation()
  const [role, setRole] = useState<AppRole | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function loadRole() {
      if (!supabase || !user) {
        if (active) setLoading(false)
        return
      }
      const { data, error } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      if (active) {
        setRole(error ? null : data.role as AppRole)
        setLoading(false)
      }
    }
    setLoading(true)
    void loadRole()
    return () => { active = false }
  }, [user])

  if (loading) return <div className="app-loading" role="status">Verifying account permissions…</div>
  if (!role || !allowedRoles.includes(role)) {
    const login = role === 'admin' ? '/admin/login' : role === 'venue_manager' ? '/venue/login' : '/player/login'
    return <Navigate to={login} replace state={{ from: location }} />
  }
  return <Outlet />
}
