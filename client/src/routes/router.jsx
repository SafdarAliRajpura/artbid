import { createBrowserRouter } from 'react-router';
import AppShell from '@/layouts/AppShell';
import HomePage from '@/pages/HomePage';
import NotFoundPage from '@/pages/NotFoundPage';
import RouteError from '@/pages/RouteError';
import RequireAuth from '@/components/auth/RequireAuth';
import GuestOnly from '@/components/auth/GuestOnly';
import { ROLES } from '@/lib/roles';

/** Every page except Home is its own chunk, so the first visit only downloads what it shows. */
const lazyPage = (load) => async () => ({ Component: (await load()).default });

/** Member dashboards: a layout route around their sections (see features/dashboard). */
const dashboardLayout = async () => ({ Component: (await import('@/features/dashboard/DashboardLayout')).default });

const devRoutes = import.meta.env.DEV
  ? [{ path: 'styleguide', handle: { title: 'Styleguide' }, lazy: lazyPage(() => import('@/pages/StyleguidePage')) }]
  : [];

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    // an empty fallback (not null: React Router treats null as "none" and warns on every load)
    hydrateFallbackElement: <></>,
    children: [
      { index: true, element: <HomePage /> },

      // Public
      { path: 'auctions', handle: { title: 'Auctions' }, lazy: lazyPage(() => import('@/pages/auctions/AuctionsPage')) },
      { path: 'auctions/:auctionId', handle: { title: 'Auction room' }, lazy: lazyPage(() => import('@/pages/auctions/AuctionRoomPage')) },
      { path: 'artworks', handle: { title: 'Gallery' }, lazy: lazyPage(() => import('@/pages/gallery/GalleryPage')) },
      { path: 'artworks/:artworkId', handle: { title: 'Artwork' }, lazy: lazyPage(() => import('@/pages/artworks/ArtworkDetailPage')) },
      { path: 'artists/:slug', handle: { title: 'Artist' }, lazy: lazyPage(() => import('@/pages/artists/ArtistProfilePage')) },

      { path: 'virtual-gallery', handle: { title: '3D gallery' }, lazy: lazyPage(() => import('@/pages/virtual-gallery/VirtualGalleryPage')) },
      { path: 'exhibitions', handle: { title: 'Exhibitions' }, lazy: lazyPage(() => import('@/pages/exhibitions/ExhibitionsPage')) },
      { path: 'exhibitions/:slug', handle: { title: 'Exhibition' }, lazy: lazyPage(() => import('@/pages/exhibitions/ExhibitionPage')) },

      // About & trust pages
      { path: 'about', handle: { title: 'About' }, lazy: lazyPage(() => import('@/pages/info/AboutPage')) },
      { path: 'how-it-works', handle: { title: 'How bidding works' }, lazy: lazyPage(() => import('@/pages/info/HowItWorksPage')) },
      { path: 'terms', handle: { title: 'Terms of use' }, lazy: lazyPage(() => import('@/pages/info/TermsPage')) },
      { path: 'privacy', handle: { title: 'Privacy' }, lazy: lazyPage(() => import('@/pages/info/PrivacyPage')) },
      { path: 'refunds', handle: { title: 'Refunds & cancellations' }, lazy: lazyPage(() => import('@/pages/info/RefundPage')) },
      { path: 'delivery', handle: { title: 'Delivery' }, lazy: lazyPage(() => import('@/pages/info/DeliveryPage')) },
      { path: 'contact', handle: { title: 'Contact us' }, lazy: lazyPage(() => import('@/pages/info/ContactPage')) },

      // Guests only
      {
        element: <GuestOnly />,
        children: [
          { path: 'login', handle: { title: 'Sign in' }, lazy: lazyPage(() => import('@/pages/auth/LoginPage')) },
          { path: 'register', handle: { title: 'Create account' }, lazy: lazyPage(() => import('@/pages/auth/RegisterPage')) },
        ],
      },

      // "Dashboard" for any signed-in member: sends each to their own
      {
        path: 'dashboard',
        element: <RequireAuth />,
        children: [{ index: true, lazy: lazyPage(() => import('@/features/dashboard/DashboardRedirect')) }],
      },

      // Artists only
      {
        element: <RequireAuth roles={[ROLES.ARTIST]} />,
        children: [
          {
            lazy: dashboardLayout,
            children: [
              { path: 'studio', handle: { title: 'Studio' }, lazy: lazyPage(() => import('@/pages/studio/StudioPage')) },
              { path: 'studio/artworks', handle: { title: 'Your artworks' }, lazy: lazyPage(() => import('@/pages/studio/StudioArtworksPage')) },
              { path: 'studio/auctions', handle: { title: 'Your auctions' }, lazy: lazyPage(() => import('@/pages/studio/StudioAuctionsPage')) },
              { path: 'studio/earnings', handle: { title: 'Earnings' }, lazy: lazyPage(() => import('@/pages/studio/EarningsPage')) },
              { path: 'studio/insights', handle: { title: 'Insights' }, lazy: lazyPage(() => import('@/pages/studio/InsightsPage')) },
              { path: 'studio/profile', handle: { title: 'Edit profile' }, lazy: lazyPage(() => import('@/pages/studio/ProfileEditPage')) },
            ],
          },
          // the forms take the full width
          { path: 'studio/artworks/new', handle: { title: 'Upload artwork' }, lazy: lazyPage(() => import('@/pages/studio/ArtworkFormPage')) },
          { path: 'studio/artworks/:artworkId/edit', handle: { title: 'Edit artwork' }, lazy: lazyPage(() => import('@/pages/studio/ArtworkFormPage')) },
          { path: 'studio/auctions/new', handle: { title: 'New auction' }, lazy: lazyPage(() => import('@/pages/studio/AuctionFormPage')) },
        ],
      },

      // Collectors only
      {
        element: <RequireAuth roles={[ROLES.BIDDER]} />,
        children: [
          {
            lazy: dashboardLayout,
            children: [
              { path: 'me', handle: { title: 'Your dashboard' }, lazy: lazyPage(() => import('@/pages/collector/CollectorOverviewPage')) },
              { path: 'me/bids', handle: { title: 'My bids' }, lazy: lazyPage(() => import('@/pages/bids/MyBidsPage')) },
              { path: 'me/purchases', handle: { title: 'Purchases' }, lazy: lazyPage(() => import('@/pages/collector/PurchasesPage')) },
            ],
          },
        ],
      },

      // Any signed-in user
      {
        element: <RequireAuth />,
        children: [
          {
            lazy: dashboardLayout,
            children: [
              { path: 'notifications', handle: { title: 'Notifications' }, lazy: lazyPage(() => import('@/pages/notifications/NotificationsPage')) },
              { path: 'account', handle: { title: 'Account' }, lazy: lazyPage(() => import('@/pages/account/AccountPage')) },
            ],
          },
          // the winner pays here; the artist can see the same page as a receipt
          { path: 'me/payments/:auctionId', handle: { title: 'Payment' }, lazy: lazyPage(() => import('@/pages/payments/PaymentPage')) },
        ],
      },

      // Admins only: the dashboard (its own layout; see AppShell)
      {
        path: 'admin',
        element: <RequireAuth roles={[ROLES.ADMIN]} />,
        children: [
          {
            lazy: async () => ({ Component: (await import('@/features/admin/AdminLayout')).default }),
            children: [
              { index: true, handle: { title: 'Dashboard' }, lazy: lazyPage(() => import('@/pages/admin/AdminOverviewPage')) },
              { path: 'live', handle: { title: 'Live floor' }, lazy: lazyPage(() => import('@/pages/admin/AdminLivePage')) },
              { path: 'auctions', handle: { title: 'Auctions · Admin' }, lazy: lazyPage(() => import('@/pages/admin/AdminAuctionsPage')) },
              { path: 'users', handle: { title: 'Users · Admin' }, lazy: lazyPage(() => import('@/pages/admin/AdminUsersPage')) },
              { path: 'artworks', handle: { title: 'Artworks · Admin' }, lazy: lazyPage(() => import('@/pages/admin/AdminArtworksPage')) },
              { path: 'payments', handle: { title: 'Payments · Admin' }, lazy: lazyPage(() => import('@/pages/admin/AdminPaymentsPage')) },
              { path: 'messages', handle: { title: 'Messages · Admin' }, lazy: lazyPage(() => import('@/pages/admin/AdminMessagesPage')) },
              { path: 'homepage', handle: { title: 'Homepage · Admin' }, lazy: lazyPage(() => import('@/pages/admin/AdminHomepagePage')) },
              { path: 'health', handle: { title: 'Health · Admin' }, lazy: lazyPage(() => import('@/pages/admin/AdminHealthPage')) },
              { path: 'log', handle: { title: 'Action log · Admin' }, lazy: lazyPage(() => import('@/pages/admin/AdminLogPage')) },
            ],
          },
        ],
      },

      ...devRoutes,

      { path: '*', handle: { title: 'Not found' }, element: <NotFoundPage /> },
    ],
  },
]);

// A page rendered without errors means the current build loads fine: allow a future
// stale-chunk auto-reload again (see RouteError).
router.subscribe((state) => {
  if (state.navigation.state !== 'idle' || state.errors) return;
  try {
    sessionStorage.removeItem('artbid_chunk_reload');
  } catch {
    /* storage unavailable */
  }
});
