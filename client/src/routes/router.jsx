import { createBrowserRouter } from 'react-router';
import AppShell from '@/layouts/AppShell';
import HomePage from '@/pages/HomePage';
import NotFoundPage from '@/pages/NotFoundPage';
import RouteError from '@/pages/RouteError';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import GalleryPage from '@/pages/gallery/GalleryPage';
import ArtworkDetailPage from '@/pages/artworks/ArtworkDetailPage';
import ArtistProfilePage from '@/pages/artists/ArtistProfilePage';
import AuctionsPage from '@/pages/auctions/AuctionsPage';
import AuctionRoomPage from '@/pages/auctions/AuctionRoomPage';
import RequireAuth from '@/components/auth/RequireAuth';
import GuestOnly from '@/components/auth/GuestOnly';
import { Spinner } from '@/components/ui';
import { ROLES } from '@/lib/roles';

/** Signed-in-only pages are split into separate chunks so public pages load faster. */
const lazyPage = (load) => async () => ({ Component: (await load()).default });

function BootLoader() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <Spinner size="lg" label="Loading ArtBid" className="text-accent" />
    </div>
  );
}

const devRoutes = import.meta.env.DEV
  ? [{ path: 'styleguide', handle: { title: 'Styleguide' }, lazy: lazyPage(() => import('@/pages/StyleguidePage')) }]
  : [];

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <BootLoader />,
    children: [
      { index: true, element: <HomePage /> },

      // Public
      { path: 'auctions', handle: { title: 'Auctions' }, element: <AuctionsPage /> },
      { path: 'auctions/:auctionId', handle: { title: 'Auction room' }, element: <AuctionRoomPage /> },
      { path: 'artworks', handle: { title: 'Gallery' }, element: <GalleryPage /> },
      { path: 'artworks/:artworkId', handle: { title: 'Artwork' }, element: <ArtworkDetailPage /> },
      { path: 'artists/:slug', handle: { title: 'Artist' }, element: <ArtistProfilePage /> },

      // Guests only
      {
        element: <GuestOnly />,
        children: [
          { path: 'login', handle: { title: 'Sign in' }, element: <LoginPage /> },
          { path: 'register', handle: { title: 'Create account' }, element: <RegisterPage /> },
        ],
      },

      // Artists only
      {
        element: <RequireAuth roles={[ROLES.ARTIST]} />,
        children: [
          { path: 'studio', handle: { title: 'Studio' }, lazy: lazyPage(() => import('@/pages/studio/StudioPage')) },
          { path: 'studio/profile', handle: { title: 'Edit profile' }, lazy: lazyPage(() => import('@/pages/studio/ProfileEditPage')) },
          { path: 'studio/artworks/new', handle: { title: 'Upload artwork' }, lazy: lazyPage(() => import('@/pages/studio/ArtworkFormPage')) },
          { path: 'studio/artworks/:artworkId/edit', handle: { title: 'Edit artwork' }, lazy: lazyPage(() => import('@/pages/studio/ArtworkFormPage')) },
          { path: 'studio/auctions/new', handle: { title: 'New auction' }, lazy: lazyPage(() => import('@/pages/studio/AuctionFormPage')) },
        ],
      },

      // Collectors only
      {
        element: <RequireAuth roles={[ROLES.BIDDER]} />,
        children: [{ path: 'me/bids', handle: { title: 'My bids' }, lazy: lazyPage(() => import('@/pages/bids/MyBidsPage')) }],
      },

      // Any signed-in user
      {
        element: <RequireAuth />,
        children: [
          { path: 'notifications', handle: { title: 'Notifications' }, lazy: lazyPage(() => import('@/pages/notifications/NotificationsPage')) },
        ],
      },

      ...devRoutes,

      { path: '*', handle: { title: 'Not found' }, element: <NotFoundPage /> },
    ],
  },
]);
