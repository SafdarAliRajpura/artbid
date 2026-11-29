import { useRef } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { homeFor } from '@/lib/roles';
import { PageLoader } from '@/components/ui';
import { AuthLayout } from '@/features/auth/AuthLayout';

/**
 * Login/register only. Signed-in visitors go straight back where they came from (or to their role's
 * home). Someone who signs in or up *here* first sees the membership card's moment, then walks in
 * through the gallery doors.
 */
export default function GuestOnly() {
  const { status, user } = useAuth();
  const location = useLocation();
  const seenGuest = useRef(false);
  if (status === 'guest') seenGuest.current = true;

  if (status === 'loading') return <PageLoader />;

  const from = location.state?.from;
  const target = status === 'authenticated' ? (from ? `${from.pathname}${from.search ?? ''}` : homeFor(user)) : null;

  // already signed in when arriving: no ceremony
  if (status === 'authenticated' && !seenGuest.current) return <Navigate to={target} replace />;

  return <AuthLayout onSuccessTarget={target} />;
}
