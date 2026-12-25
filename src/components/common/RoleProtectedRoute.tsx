import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'

export type AppRole = 'admin' | 'venue_manager' | 'player' | 'coach'

export default function RoleProtectedRoute({ allowedRoles }: { allowedRoles: AppRole[] }) {
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const [role, setRole] = useState<AppRole | null>(null)
  const [roleLoading, setRoleLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function loadRole() {
      if (authLoading) return
      if (!supabase || !user) {
        if (active) { setRole(null); setRoleLoading(false) }
        return
      }
      setRoleLoading(true)
      const { data, error } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      if (!active) return
      setRole(error ? null : data.role as AppRole)
      setRoleLoading(false)
    }
    void loadRole()
    return () => { active = false }
  }, [user, authLoading])

  if (authLoading || roleLoading) return <div className="app-loading" role="status">Verifying account permissions…</div>
  if (!user) return <Navigate to="/player/login" replace state={{ from: location }} />
  if (!role || !allowedRoles.includes(role)) {
    const login = role === 'admin' ? '/admin/login' : role === 'venue_manager' ? '/venue/login' : role === 'coach' ? '/player/login' : '/player/login'
    return <Navigate to={login} replace state={{ from: location }} />
  }
  return <Outlet />
}
