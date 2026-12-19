import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { dashboardFor, isDashboardPage } from '@/features/dashboard/nav';
import { paths } from '@/routes/paths';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/context/NotificationContext';
import { roleLabel } from '@/lib/roles';
import { Avatar, Button, Skeleton } from '@/components/ui';
import { UserMenu } from '@/components/layout/UserMenu';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { RouteProgress } from '@/components/layout/RouteProgress';
import { GalleryCursor } from '@/components/layout/GalleryCursor';
import { Logo } from '@/components/brand/Logo';
import { GalleryDoors } from '@/features/transitions/GalleryDoors';
import { cn } from '@/lib/cn';
import { startReveal } from '@/lib/reveal';
import { SiteBanner } from '@/features/site/SiteBanner';

const FOOTER_COLUMNS = [
  {
    title: 'Explore',
    links: [
      { to: paths.auctions, label: 'Live auctions' },
      { to: paths.gallery, label: 'The gallery' },
      { to: paths.exhibitions, label: 'Exhibitions' },
      { to: paths.virtualGallery, label: '3D gallery' },
      { to: `${paths.auctions}?status=ended`, label: 'Recent results' },
    ],
  },
  {
    title: 'Take part',
    links: [
      { to: paths.howItWorks, label: 'How bidding works' },
      { to: `${paths.register}?role=bidder`, label: 'Start collecting' },
      { to: `${paths.register}?role=artist`, label: 'Start selling' },
    ],
  },
  {
    title: 'ArtBid',
    links: [
      { to: paths.about, label: 'About' },
      { to: paths.contact, label: 'Contact us' },
      { to: paths.refunds, label: 'Refunds & cancellations' },
      { to: paths.delivery, label: 'Delivery' },
      { to: paths.terms, label: 'Terms of use' },
      { to: paths.privacy, label: 'Privacy' },
    ],
  },
];

function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-line bg-[color-mix(in_oklab,var(--surface-sunken)_40%,var(--canvas))]">
      <div data-reveal-stagger className="page-shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Link to={paths.home} aria-label="ArtBid home" className="group inline-flex">
            <Logo markClassName="w-9" textClassName="text-[1.75rem]" />
          </Link>
          <p className="mt-3 text-sm text-fg-muted">
            Live auctions for original art. Discover great artists and bid the moment a piece speaks to you.
          </p>
        </div>
        {FOOTER_COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="eyebrow text-fg-subtle">{column.title}</h2>
            <ul className="mt-4 space-y-1">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="inline-block py-1.5 text-sm text-fg-muted transition-colors hover:text-accent"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="page-shell flex flex-col gap-2 py-6 text-xs text-fg-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ArtBid. All rights reserved.</p>
          <ul className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {['Original art', 'Transparent live bidding', 'Secure payments'].map((item, i) => (
              <li key={item} className="flex items-center gap-2.5">
                {i > 0 && <span aria-hidden="true" className="size-1 rounded-full bg-accent/70" />}
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}

function HeaderLogo() {
  return (
    <Link to={paths.home} aria-label="ArtBid home" className="group inline-flex">
      <Logo markClassName="w-7 sm:w-8" textClassName="text-[1.45rem] sm:text-2xl" />
    </Link>
  );
}

// a gold underline sweeps in under the link you point at, and stays under the current page
const desktopLink = ({ isActive }) =>
  cn(
    'relative whitespace-nowrap py-1 text-sm tracking-wide transition-colors duration-200',
    'after:absolute after:inset-x-0 after:-bottom-1 after:h-px after:origin-left after:bg-accent after:transition-transform after:duration-300 after:ease-gallery',
    isActive ? 'text-fg after:scale-x-100' : 'text-fg-muted after:scale-x-0 hover:text-fg hover:after:scale-x-100'
  );

/** Pages that share a layout (sign in / sign up) count as one page, so switching keeps its state. */
/** Sign-in and sign-up share one page; so do a dashboard's sections (it animates its own page). */
const pageKey = (pathname) =>
  pathname === '/login' || pathname === '/register' ? 'auth' : isDashboardPage(pathname) ? 'dashboard' : pathname;

const mobileLink = ({ isActive }) =>
  cn(
    'rounded-md px-3 py-3 text-base transition-colors duration-200',
    isActive ? 'bg-accent-soft text-accent' : 'text-fg-muted hover:bg-hover hover:text-fg'
  );

export default function RootLayout() {
  const { status, user, artistProfile, isAuthenticated, isArtist, isBidder, isAdmin, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const location = useLocation();

  // Any navigation (logo, Back, a link inside a page) closes the mobile menu
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // entrances: sections and cards rise in as they reach the screen, images fade in as they load
  useEffect(() => startReveal(), []);

  // …and so does Escape
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => event.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const navItems = [
    { to: paths.auctions, label: 'Auctions' },
    { to: paths.gallery, label: 'Gallery' },
    ...(isAuthenticated ? [{ to: dashboardFor(user.role), label: 'Dashboard' }] : []),
  ];

  // the pages people look for first when they want to know who we are or reach us
  const infoItems = [
    { to: paths.howItWorks, label: 'How it works' },
    { to: paths.about, label: 'About us' },
    { to: paths.contact, label: 'Contact us' },
  ];

  async function handleMobileLogout() {
    closeMenu();
    await logout();
    navigate(paths.home);
  }

  return (
    <div className="grain flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-fg"
      >
        Skip to content
      </a>

      <SiteBanner />

      <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 md:bg-canvas/80 md:backdrop-blur-md">
        <nav aria-label="Main" className="page-shell flex h-16 items-center justify-between gap-6">
          <HeaderLogo />

          <div className="hidden items-center gap-5 lg:flex xl:gap-8">
            {[...navItems, ...infoItems].map((item) => (
              <NavLink key={item.to} to={item.to} className={desktopLink}>
                {item.label}
              </NavLink>
            ))}

            <div className="flex items-center gap-2 border-l border-line pl-6">
              <ThemeToggle />
              {status === 'loading' ? (
                <Skeleton className="h-8 w-28 rounded-full" />
              ) : isAuthenticated ? (
                <>
                  <NotificationBell />
                  <UserMenu />
                </>
              ) : (
                <>
                  <Button as={Link} to={paths.login} variant="ghost" size="sm">
                    Sign in
                  </Button>
                  <Button as={Link} to={paths.register} variant="outline" size="sm">
                    Join ArtBid
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 lg:hidden">
            <ThemeToggle />
            {isAuthenticated && <NotificationBell />}
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-hover hover:text-fg"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="sr-only">{menuOpen ? 'Close menu' : 'Open menu'}</span>
              {/* three lines that fold into an ✕ */}
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  d="M4 7h16"
                  className={cn(
                    'origin-center transition-transform duration-300 ease-gallery [transform-box:fill-box]',
                    menuOpen && 'translate-y-[5px] rotate-45'
                  )}
                />
                <path
                  strokeLinecap="round"
                  d="M4 12h16"
                  className={cn(
                    'origin-center transition-[opacity,scale] duration-200 [transform-box:fill-box]',
                    menuOpen && 'scale-x-0 opacity-0'
                  )}
                />
                <path
                  strokeLinecap="round"
                  d="M4 17h16"
                  className={cn(
                    'origin-center transition-[translate,rotate,stroke-dasharray] duration-300 ease-gallery [transform-box:fill-box]',
                    menuOpen ? '-translate-y-[5px] -rotate-45 [stroke-dasharray:16_16]' : '[stroke-dasharray:10_16]'
                  )}
                />
              </svg>
            </button>
          </div>
        </nav>

        {/* the mobile menu slides open and closed (it stays in the page, inert while closed) */}
        <div
          id="mobile-menu"
          inert={!menuOpen}
          className={cn(
            'grid border-line transition-[grid-template-rows,border-color] duration-300 ease-gallery lg:hidden',
            menuOpen ? 'grid-rows-[1fr] border-t' : 'grid-rows-[0fr] border-t border-transparent'
          )}
        >
          <div className="overflow-hidden">
            <div
              className={cn(
                'page-shell flex flex-col gap-1 py-4 transition-[opacity,translate] duration-300 ease-gallery',
                menuOpen ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
              )}
            >
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={mobileLink} onClick={closeMenu}>
                  {item.label}
                </NavLink>
              ))}

              <div className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
                {infoItems.map((item) => (
                  <NavLink key={item.to} to={item.to} className={mobileLink} onClick={closeMenu}>
                    {item.label}
                  </NavLink>
                ))}
              </div>

              {isAuthenticated && (
                <div className="mt-3 border-t border-line pt-4">
                  <div className="flex items-center gap-3 px-3">
                    <Avatar name={user.name} src={user.avatarUrl} size="lg" />
                    <div>
                      <p className="text-sm font-medium">{user.name}</p>
                      <p className="text-xs text-fg-subtle">{roleLabel(user.role)}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-col gap-1">
                    {isArtist && artistProfile && (
                      <NavLink to={paths.artist(artistProfile.slug)} className={mobileLink} onClick={closeMenu}>
                        Public profile
                      </NavLink>
                    )}
                    {/* the account menu's links on desktop; phones have no account menu */}
                    {isBidder && (
                      <NavLink to={paths.myBids} className={mobileLink} onClick={closeMenu}>
                        My bids
                      </NavLink>
                    )}
                    <NavLink to={paths.notifications} className={mobileLink} onClick={closeMenu}>
                      Notifications
                      {unreadCount > 0 && <span className="ml-2 tabular-nums text-accent">{unreadCount}</span>}
                    </NavLink>
                    <NavLink to={paths.account} className={mobileLink} onClick={closeMenu}>
                      Account
                    </NavLink>
                    <button
                      type="button"
                      onClick={handleMobileLogout}
                      className="rounded-md px-3 py-3 text-left text-base text-fg-muted transition-colors hover:bg-hover hover:text-fg"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}

              {status === 'guest' && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button as={Link} to={paths.login} onClick={closeMenu} variant="secondary" size="lg">
                    Sign in
                  </Button>
                  <Button as={Link} to={paths.register} onClick={closeMenu} size="lg">
                    Join
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main id="main" className="page-shell flex-1 py-10 sm:py-14">
        {/* each new page settles into place */}
        <div key={pageKey(location.pathname)} className="motion-safe:animate-page-in">
          <Outlet />
        </div>
      </main>

      <SiteFooter />
      <RouteProgress />
      <GalleryCursor />
      <GalleryDoors />
    </div>
  );
}
