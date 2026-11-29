import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { paths } from '@/routes/paths';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/context/NotificationContext';
import { roleLabel } from '@/lib/roles';
import { Avatar, Button, Skeleton } from '@/components/ui';
import { UserMenu } from '@/components/layout/UserMenu';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { GalleryCursor } from '@/components/layout/GalleryCursor';
import { Logo } from '@/components/brand/Logo';
import { GalleryDoors } from '@/features/transitions/GalleryDoors';
import { cn } from '@/lib/cn';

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
      { to: paths.terms, label: 'Terms of use' },
      { to: paths.privacy, label: 'Privacy' },
    ],
  },
];

function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-line bg-[color-mix(in_oklab,var(--surface-sunken)_40%,var(--canvas))]">
      <div className="page-shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Link to={paths.home} aria-label="ArtBid home" className="group inline-flex">
            <Logo markClassName="w-9" textClassName="text-[1.75rem]" />
          </Link>
          <p className="mt-3 text-sm text-fg-muted">
            Live auctions for original digital art. Discover independent artists and bid the moment a piece speaks to you.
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
          <p>© {new Date().getFullYear()} ArtBid · A Brainy Beam internship project</p>
          <p>Transparent live bidding · No tracking cookies</p>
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

const desktopLink = ({ isActive }) =>
  cn(
    'relative py-1 text-sm tracking-wide transition-colors duration-200',
    isActive
      ? 'text-fg after:absolute after:inset-x-0 after:-bottom-1 after:h-px after:bg-accent'
      : 'text-fg-muted hover:text-fg'
  );

const mobileLink = ({ isActive }) =>
  cn(
    'rounded-md px-3 py-3 text-base transition-colors duration-200',
    isActive ? 'bg-accent-soft text-accent' : 'text-fg-muted hover:bg-hover hover:text-fg'
  );

export default function RootLayout() {
  const { status, user, artistProfile, isAuthenticated, isArtist, isBidder, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const location = useLocation();

  // Any navigation (logo, Back, a link inside a page) closes the mobile menu
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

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
    { to: paths.exhibitions, label: 'Exhibitions' },
    ...(isArtist ? [{ to: paths.studio, label: 'Studio' }] : []),
    ...(isBidder ? [{ to: paths.myBids, label: 'My bids' }] : []),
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

      <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 md:bg-canvas/80 md:backdrop-blur-md">
        <nav aria-label="Main" className="page-shell flex h-16 items-center justify-between">
          <HeaderLogo />

          <div className="hidden items-center gap-8 md:flex">
            {navItems.map((item) => (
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

          <div className="flex items-center gap-1 md:hidden">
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
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                {menuOpen ? (
                  <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h10" />
                )}
              </svg>
            </button>
          </div>
        </nav>

        {menuOpen && (
          <div id="mobile-menu" className="border-t border-line md:hidden motion-safe:animate-fade-in">
            <div className="page-shell flex flex-col gap-1 py-4">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={mobileLink} onClick={closeMenu}>
                  {item.label}
                </NavLink>
              ))}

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
                    <NavLink to={paths.notifications} className={mobileLink} onClick={closeMenu}>
                      Notifications
                      {unreadCount > 0 && <span className="ml-2 tabular-nums text-accent">{unreadCount}</span>}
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
        )}
      </header>

      <main id="main" className="page-shell flex-1 py-10 sm:py-14">
        <Outlet />
      </main>

      <SiteFooter />
      <GalleryCursor />
      <GalleryDoors />
    </div>
  );
}
