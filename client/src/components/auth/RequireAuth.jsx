import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { paths } from '@/routes/paths';
import { PageLoader } from '@/components/ui';
import AccessDenied from './AccessDenied';

/** Layout route guard. <RequireAuth roles={['artist']} /> */
export default function RequireAuth({ roles }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <PageLoader label="Checking your session" />;

  if (status !== 'authenticated') {
    return <Navigate to={paths.login} replace state={{ from: location }} />;
  }

  if (roles && !roles.includes(user.role)) return <AccessDenied requiredRoles={roles} />;

  return <Outlet />;
}
