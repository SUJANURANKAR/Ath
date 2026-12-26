import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/common/ProtectedRoute'
import RoleProtectedRoute from './components/common/RoleProtectedRoute'
import AppLayout from './layouts/AppLayout'
import AuthLayout from './layouts/AuthLayout'
import RoleLoginPage from './pages/auth/RoleLoginPage'
import SignupPage from './pages/auth/SignupPage'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'
import DashboardPage from './pages/dashboard/DashboardPage'
import AcademiesPage from './pages/academies/AcademiesPage'
import MyAcademiesPage from './pages/academies/MyAcademiesPage'
import TeamsPage from './pages/teams/TeamsPage'
import TournamentsPage from './pages/tournaments/TournamentsPage'
import MatchesPage from './pages/matches/MatchesPage'
import VenuesPage from './pages/venues/VenuesPage'
import BookingsPage from './pages/bookings/BookingsPage'
import CommunityPage from './pages/community/CommunityPage'
import ProfilePage from './pages/profile/ProfilePage'
import NotFoundPage from './pages/NotFoundPage'
import PortalHomePage from './pages/PortalHomePage'
import NormalizationLabPage from './pages/dbms/NormalizationLabPage'
import CoachesPage from './pages/coaches/CoachesPage'
import CoachProfilePage from './pages/coaches/CoachProfilePage'
import CoachingRequestsPage from './pages/coaches/CoachingRequestsPage'
import CoachingLifecyclePage from './pages/coaches/CoachingLifecyclePage'
import DocumentUploadsPage from './pages/profile/DocumentUploadsPage'
import CoachLayout from './layouts/CoachLayout'
import AcademyManagementPage from './pages/venue/AcademyManagementPage'

function AppRoutes() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Navigate to="/player/login" replace />} />
        <Route path="/admin/login" element={<RoleLoginPage />} />
        <Route path="/venue/login" element={<RoleLoginPage />} />
        <Route path="/player/login" element={<RoleLoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<RoleProtectedRoute allowedRoles={['player']} />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="/teams" element={<TeamsPage />} />
            <Route path="/academies" element={<AcademiesPage />} />
            <Route path="/my-academies" element={<MyAcademiesPage />} />
            <Route path="/tournaments" element={<TournamentsPage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/venues" element={<VenuesPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/dbms-lab" element={<NormalizationLabPage />} />
            <Route path="/coaches" element={<CoachesPage />} />
            <Route path="/my-coaching" element={<CoachingRequestsPage />} />
            <Route path="/my-sessions" element={<CoachingLifecyclePage />} />
            <Route path="/documents" element={<DocumentUploadsPage />} />
            <Route path="/coach/apply" element={<CoachProfilePage applyMode />} />
          </Route>
        </Route>
        <Route element={<RoleProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin" element={<PortalHomePage portal="admin" />} />
        </Route>
        <Route element={<RoleProtectedRoute allowedRoles={['coach']} />}>
          <Route path="/coach" element={<CoachLayout />}>
            <Route index element={<CoachProfilePage />} />
            <Route path="requests" element={<CoachingRequestsPage asCoach />} />
            <Route path="sessions" element={<CoachingLifecyclePage asCoach />} />
            <Route path="documents" element={<DocumentUploadsPage coachMode />} />
          </Route>
        </Route>
        <Route element={<RoleProtectedRoute allowedRoles={['venue_manager']} />}>
          <Route path="/venue" element={<PortalHomePage portal="venue" />} />
          <Route path="/venue/academies" element={<AcademyManagementPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
