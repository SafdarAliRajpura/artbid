import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { homeFor } from '@/lib/roles';
import { PageLoader } from '@/components/ui';

/** Login/register only. Signed-in users go back where they came from, or to their role's home. */
export default function GuestOnly() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <PageLoader />;

  if (status === 'authenticated') {
    const from = location.state?.from;
    const target = from ? `${from.pathname}${from.search ?? ''}` : homeFor(user);
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
