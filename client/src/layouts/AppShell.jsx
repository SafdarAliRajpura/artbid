import { useEffect } from 'react';
import { ScrollRestoration } from 'react-router';
import { ToastProvider } from '@/context/ToastContext';
import { NotificationProvider } from '@/context/NotificationContext';
import { TitleManager, RouteAnnouncer } from '@/components/layout/RouteEffects';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { useAuth } from '@/hooks/useAuth';
import { hideBootLoader, markBootStage } from '@/lib/bootLoader';
import RootLayout from './RootLayout';

function BootLoaderDismiss() {
  const { status } = useAuth();

  useEffect(() => markBootStage('shell'), []);

  useEffect(() => {
    if (status !== 'loading') {
      hideBootLoader();
    }
  }, [status]);

  return null;
}

export default function AppShell() {
  return (
    <ToastProvider>
      <NotificationProvider>
        <BootLoaderDismiss />
        <ScrollRestoration />
        <TitleManager />
        <RouteAnnouncer />
        <OfflineBanner />
        <RootLayout />
      </NotificationProvider>
    </ToastProvider>
  );
}
