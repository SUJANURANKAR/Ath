import AdminDashboard from './admin/AdminDashboard'
import VenueDashboard from './venue/VenueDashboard'

export default function PortalHomePage({ portal }: { portal: 'admin' | 'venue' }) {
  return portal === 'admin' ? <AdminDashboard /> : <VenueDashboard />
}
