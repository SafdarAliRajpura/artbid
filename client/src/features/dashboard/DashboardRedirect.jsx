import { Navigate } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { dashboardFor } from './nav';

/** /dashboard: every member's own dashboard, whatever their role. */
export default function DashboardRedirect() {
  const { user } = useAuth();
  return <Navigate to={dashboardFor(user.role)} replace />;
}
