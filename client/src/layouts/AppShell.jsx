import { useEffect } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { ToastProvider } from '@/context/ToastContext';
import { NotificationProvider } from '@/context/NotificationContext';
import { TitleManager, RouteAnnouncer } from '@/components/layout/RouteEffects';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { hideBootLoader, markBootStage } from '@/lib/bootLoader';
import { prefetchCommonPages } from '@/lib/idlePrefetch';
import RootLayout from './RootLayout';

/**
 * The loader leaves as soon as the shell has painted. The session check doesn't hold the whole
 * page back: the header shows a skeleton and protected pages show their own loader meanwhile.
 */
function BootLoaderDismiss() {
  useEffect(() => {
    markBootStage('shell');
    // after the first paint of the shell, so the swap from loader to page is seamless
    const frame = requestAnimationFrame(() => hideBootLoader());
    prefetchCommonPages(); // after the page has loaded and the browser is idle
    return () => cancelAnimationFrame(frame);
  }, []);

  return null;
}

/** The admin dashboard brings its own full-screen layout (no public header or footer). */
const inDashboard = (pathname) => pathname === '/admin' || pathname.startsWith('/admin/');

export default function AppShell() {
  const { pathname } = useLocation();
  return (
    <ToastProvider>
      <NotificationProvider>
        <BootLoaderDismiss />
        <ScrollRestoration />
        <TitleManager />
        <RouteAnnouncer />
        <OfflineBanner />
        {inDashboard(pathname) ? <Outlet /> : <RootLayout />}
      </NotificationProvider>
    </ToastProvider>
  );
}
