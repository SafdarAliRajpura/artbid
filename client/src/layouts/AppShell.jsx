import { ScrollRestoration } from 'react-router';
import { ToastProvider } from '@/context/ToastContext';
import { NotificationProvider } from '@/context/NotificationContext';
import { TitleManager, RouteAnnouncer } from '@/components/layout/RouteEffects';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import RootLayout from './RootLayout';

export default function AppShell() {
  return (
    <ToastProvider>
      <NotificationProvider>
        <ScrollRestoration />
        <TitleManager />
        <RouteAnnouncer />
        <OfflineBanner />
        <RootLayout />
      </NotificationProvider>
    </ToastProvider>
  );
}
