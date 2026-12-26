import { NavLink, Outlet } from 'react-router-dom'
import { Activity, ClipboardList, UserRound, LogOut, CalendarDays, Files } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function CoachLayout() {
  const { user, signOut } = useAuth()
  const links = [
    { to: '/coach', label: 'My Profile', icon: UserRound, end: true },
    { to: '/coach/requests', label: 'Coaching Requests', icon: ClipboardList },
    { to: '/coach/sessions', label: 'Availability & Sessions', icon: CalendarDays },
    { to: '/coach/documents', label: 'Certificates', icon: Files },
  ]
  return <div className="app-shell">
    <aside className="sidebar">
      <NavLink to="/coach" className="brand-lockup"><span className="brand-icon"><Activity size={21}/></span><strong>AthletiQ Coach</strong></NavLink>
      <div className="nav-caption">COACH WORKSPACE</div>
      <nav className="sidebar-navigation">{links.map(({to,label,icon:Icon,end})=><NavLink key={to} to={to} end={end} className={({isActive})=>isActive?'side-link active':'side-link'}><Icon size={18}/><span>{label}</span></NavLink>)}</nav>
      <div className="sidebar-spacer"/>
      <div className="sidebar-player"><span className="player-avatar">{user?.email?.slice(0,1).toUpperCase()??'C'}</span><span className="player-meta"><b>{user?.email??'Coach'}</b><small>Coach account</small></span></div>
      <button className="side-link logout-button" type="button" onClick={()=>void signOut()}><LogOut size={18}/><span>Sign out</span></button>
    </aside>
    <main className="main-area"><header className="topbar"><div className="topbar-title">AthletiQ <span>/</span> Coach Portal</div></header><div className="page-container"><Outlet/></div></main>
  </div>
}
