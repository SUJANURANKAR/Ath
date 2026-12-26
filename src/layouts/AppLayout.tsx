import { useState } from 'react'
import {
  Activity,
  Award,
  GraduationCap,
  Bell,
  CalendarDays,
  CalendarPlus,
  Home,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Search,
  Trophy,
  Users,
  X,
  UserRound,
  Database,
} from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const navigation = [
  { to: '/', label: 'Dashboard', icon: Home, end: true },
  { to: '/teams', label: 'Teams', icon: Users },
  { to: '/academies', label: 'Academies', icon: GraduationCap },
  { to: '/my-academies', label: 'My Academies', icon: GraduationCap },
  { to: '/coaches', label: 'Find a Coach', icon: Users },
  { to: '/my-coaching', label: 'My Coaching', icon: CalendarDays },
  { to: '/coach/apply', label: 'Apply as Coach', icon: Award },
  { to: '/tournaments', label: 'Tournaments', icon: Trophy },
  { to: '/matches', label: 'Matches', icon: CalendarDays },
  { to: '/venues', label: 'Venues', icon: MapPin },
  { to: '/bookings', label: 'Bookings', icon: CalendarPlus },
  { to: '/community', label: 'Community', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: UserRound },
  { to: '/dbms-lab', label: 'DA', icon: Database },
]

export default function AppLayout() {
  const { user, signOut } = useAuth()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [signOutError, setSignOutError] = useState('')

  async function handleSignOut() {
    setSignOutError('')
    try {
      await signOut()
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Unable to sign out. Please try again.')
    }
  }

  const initials = user?.email?.slice(0, 1).toUpperCase() ?? 'A'
  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Athlete'

  return (
    <div className="app-shell">
      {mobileNavOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <NavLink to="/" className="brand-lockup" onClick={() => setMobileNavOpen(false)}>
          <span className="brand-icon"><Activity size={21} /></span>
          <strong>AthletiQ</strong>
          <button
            className="sidebar-close"
            type="button"
            aria-label="Close navigation"
            onClick={(event) => {
              event.preventDefault()
              setMobileNavOpen(false)
            }}
          >
            <X size={19} />
          </button>
        </NavLink>

        <div className="nav-caption">WORKSPACE</div>
        <nav className="sidebar-navigation" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) => isActive ? 'side-link active' : 'side-link'}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-player">
          <span className="player-avatar">{initials}</span>
          <span className="player-meta">
            <b>{displayName}</b>
            <small>Player account</small>
          </span>
        </div>

        {signOutError && <p className="form-error sidebar-error" role="alert">{signOutError}</p>}
        <button className="side-link logout-button" type="button" onClick={handleSignOut}>
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-leading">
            <button
              className="mobile-menu-button"
              type="button"
              aria-label="Open navigation"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="topbar-title">AthletiQ <span>/</span> Community Sports</div>
          </div>

          <div className="topbar-tools">
            <label className="search-field">
              <Search size={16} />
              <input aria-label="Search" placeholder="Search teams, matches…" />
            </label>
            <button className="icon-action" type="button" aria-label="Notifications">
              <Bell size={19} />
            </button>
            <NavLink to="/profile" className="mini-avatar" aria-label="Open profile">
              {initials}
            </NavLink>
          </div>
        </header>

        <div className="page-container">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
