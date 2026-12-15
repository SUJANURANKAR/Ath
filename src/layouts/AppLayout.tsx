import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Activity, Bell, CalendarDays, Home, LogOut, MapPin, MessageCircle, Search, Trophy, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
const links = [
  { to: '/', label: 'Dashboard', icon: Home, end: true },
  { to: '/teams', label: 'Teams', icon: Users },
  { to: '/tournaments', label: 'Tournaments', icon: Trophy },
  { to: '/matches', label: 'Matches', icon: CalendarDays },
  { to: '/community', label: 'Community', icon: MessageCircle },
  { to: '/venues', label: 'Venues', icon: MapPin },
]
export default function AppLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  async function signOut() { await supabase?.auth.signOut(); navigate('/login') }
  return <div className="app-shell">
    <aside className="sidebar"><NavLink to="/" className="brand-lockup"><span className="brand-icon"><Activity/></span><strong>AthletiQ</strong></NavLink>
      <div className="nav-caption">WORKSPACE</div><nav>{links.map(({to,label,icon:Icon,end})=><NavLink key={to} to={to} end={end} className={({isActive})=>isActive?'side-link active':'side-link'}><Icon size={18}/>{label}</NavLink>)}</nav>
      <div className="sidebar-spacer"/><div className="sidebar-player"><span className="player-avatar">{user?.email?.slice(0,1).toUpperCase() ?? 'A'}</span><span className="player-meta"><b>{user?.email?.split('@')[0] ?? 'Athlete'}</b><small>Player account</small></span></div>
      <button className="side-link logout-button" onClick={signOut}><LogOut size={18}/>Log out</button>
    </aside>
    <main className="main-area"><header className="topbar"><div className="topbar-title">AthletiQ <span>/</span> Community Sports</div><div className="topbar-tools"><label className="search-field"><Search size={16}/><input placeholder="Search teams, matches…"/></label><button className="icon-action" aria-label="Notifications"><Bell size={19}/></button><NavLink to="/profile" className="mini-avatar">{user?.email?.slice(0,1).toUpperCase() ?? 'A'}</NavLink></div></header><div className="page-container"><Outlet/></div></main>
  </div>
}