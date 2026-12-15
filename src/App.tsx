import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import AppLayout from './layouts/AppLayout'
import AuthLayout from './layouts/AuthLayout'
import LoginPage from './pages/auth/LoginPage'
import SignupPage from './pages/auth/SignupPage'
import DashboardPage from './pages/dashboard/DashboardPage'
import TeamsPage from './pages/teams/TeamsPage'
import TournamentsPage from './pages/tournaments/TournamentsPage'
import MatchesPage from './pages/matches/MatchesPage'
import CommunityPage from './pages/community/CommunityPage'
import VenuesPage from './pages/venues/VenuesPage'
import ProfilePage from './pages/profile/ProfilePage'
import NotFoundPage from './pages/NotFoundPage'

function AppRoutes() {
  const { user, loading } = useAuth()
  if (loading) return <div className="app-loading">Loading AthletiQ…</div>
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route path="/signup" element={user ? <Navigate to="/" replace /> : <SignupPage />} />
      </Route>
      <Route element={user ? <AppLayout /> : <Navigate to="/login" replace />}>
        <Route index element={<DashboardPage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/tournaments" element={<TournamentsPage />} />
        <Route path="/matches" element={<MatchesPage />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/venues" element={<VenuesPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default function App() {
  return <AuthProvider><AppRoutes /></AuthProvider>
}