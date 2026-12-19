import { paths } from '@/routes/paths';
import { ROLES } from '@/lib/roles';

/**
 * The two member dashboards' sections. Collectors and artists each get their own; an admin has
 * the admin dashboard, so the shared pages (notifications, account) show without a side menu.
 */
export const COLLECTOR_NAV = [
  { to: paths.me, label: 'Overview', icon: 'overview', end: true },
  { to: paths.myBids, label: 'My bids', icon: 'auctions' },
  { to: paths.purchases, label: 'Purchases', icon: 'receipt' },
  { to: paths.notifications, label: 'Notifications', icon: 'bell', unread: true },
  { to: paths.account, label: 'Account', icon: 'account' },
];

export const ARTIST_NAV = [
  { to: paths.studio, label: 'Overview', icon: 'overview', end: true },
  { to: paths.studioArtworks, label: 'Artworks', icon: 'artworks' },
  { to: paths.studioAuctions, label: 'Auctions', icon: 'auctions' },
  { to: paths.studioEarnings, label: 'Earnings', icon: 'wallet' },
  { to: paths.studioInsights, label: 'Insights', icon: 'chart' },
  { to: paths.studioProfile, label: 'Profile', icon: 'profile' },
  { to: paths.notifications, label: 'Notifications', icon: 'bell', unread: true },
  { to: paths.account, label: 'Account', icon: 'account' },
];

export const navFor = (role) => (role === ROLES.ARTIST ? ARTIST_NAV : role === ROLES.BIDDER ? COLLECTOR_NAV : null);

/** Each member's own dashboard (the "Dashboard" link in the header and account menu). */
export const dashboardFor = (role) =>
  role === ROLES.ARTIST ? paths.studio : role === ROLES.ADMIN ? paths.admin : paths.me;

const SECTIONS = new Set([...COLLECTOR_NAV, ...ARTIST_NAV].map((item) => item.to));

/**
 * Pages inside a dashboard share one key, so moving between its sections keeps the side menu
 * still and only the page itself settles in (see RootLayout and DashboardLayout).
 */
export const isDashboardPage = (pathname) => SECTIONS.has(pathname.replace(/\/+$/, '') || '/');
