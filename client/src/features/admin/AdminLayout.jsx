import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatches, useNavigate } from 'react-router';
import { paths } from '@/routes/paths';
import { useAuth } from '@/hooks/useAuth';
import { useSocketConnected } from '@/hooks/useSocket';
import { Avatar } from '@/components/ui';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { RouteProgress } from '@/components/layout/RouteProgress';
import { Logo } from '@/components/brand/Logo';
import { cn } from '@/lib/cn';
import { startReveal } from '@/lib/reveal';
import { Icon } from './icons';
import { PanelHost } from './panels';
import { CommandPalette, SHORTCUT } from './CommandPalette';
import { VaultDoor } from './VaultDoor';

const NAV = [
  { to: paths.admin, label: 'Overview', icon: 'overview', end: true },
  { to: paths.adminLive, label: 'Live floor', icon: 'live' },
  { to: paths.adminAuctions, label: 'Auctions', icon: 'auctions' },
  { to: paths.adminUsers, label: 'Users', icon: 'users' },
  { to: paths.adminArtworks, label: 'Artworks', icon: 'artworks' },
  { to: paths.adminPayments, label: 'Payments', icon: 'payments' },
  { to: paths.adminMessages, label: 'Messages', icon: 'messages' },
  { to: paths.adminHomepage, label: 'Homepage', icon: 'site' },
  { to: paths.adminHealth, label: 'Health', icon: 'shield' },
  { to: paths.adminLog, label: 'Action log', icon: 'log' },
];

const navLink = ({ isActive }) =>
  cn(
    'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-200',
    isActive ? 'bg-accent-soft text-accent' : 'text-fg-muted hover:bg-hover hover:text-fg'
  );

function LiveDot() {
  const connected = useSocketConnected();
  return (
    <span
      className="inline-flex items-center gap-2 text-xs text-fg-subtle"
      title={connected ? 'Live updates are on' : 'Reconnecting…'}
    >
      <span className="relative flex size-2">
        {connected && <span className="absolute inset-0 rounded-full bg-success motion-safe:animate-ping" />}
        <span className={cn('relative size-2 rounded-full', connected ? 'bg-success' : 'bg-warning')} />
      </span>
      {connected ? 'Live' : 'Reconnecting'}
    </span>
  );
}

function SideNav({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 pb-6 pt-1">
        <Link to={paths.admin} onClick={onNavigate} className="inline-flex items-center gap-2" aria-label="Dashboard overview">
          <Logo markClassName="w-7" textClassName="text-[1.35rem]" />
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-accent">
            Admin
          </span>
        </Link>
      </div>

      <nav aria-label="Dashboard" className="flex-1 space-y-1">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={navLink} onClick={onNavigate}>
            {({ isActive }) => (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-accent transition-transform duration-300 ease-gallery',
                    isActive ? 'scale-y-100' : 'scale-y-0'
                  )}
                />
                <Icon name={item.icon} className="size-[1.15rem] transition-transform duration-300 group-hover:scale-110" />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-6 space-y-1 border-t border-line pt-4">
        <Link
          to={paths.home}
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-fg-muted transition-colors hover:bg-hover hover:text-fg"
        >
          <Icon name="site" className="size-[1.15rem]" />
          View the site
        </Link>
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <Avatar name={user.name} src={user.avatarUrl} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-fg" title={user.name}>
              {user.name}
            </p>
            <p className="text-xs text-fg-subtle">Admin</p>
          </div>
          <ThemeToggle className="size-9 shrink-0" />
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate(paths.home);
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-fg-muted transition-colors hover:bg-hover hover:text-fg"
        >
          <Icon name="signout" className="size-[1.15rem]" />
          Sign out
        </button>
      </div>
    </div>
  );
}

/**
 * The admin dashboard's own full-screen layout: a sidebar (a drawer on phones), a slim top bar
 * with the page title and the live-connection light, and the page. A soft light follows the
 * pointer across the workspace (a CSS variable: no re-renders).
 */
export default function AdminLayout() {
  const location = useLocation();
  const matches = useMatches();
  const title =
    [...matches]
      .reverse()
      .find((m) => m.handle?.title)
      ?.handle.title.replace(' · Admin', '') ?? 'Dashboard';
  const [drawer, setDrawer] = useState(false);
  const mainRef = useRef(null);
  const drawerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const drawerWasOpen = useRef(false);

  useEffect(() => startReveal(), []);
  useEffect(() => setDrawer(false), [location.pathname]);
  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (event) => event.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  // Focus moves into the drawer when it opens and back to the menu button when it closes
  // (unless something else already took focus, e.g. the page after a link was followed).
  useEffect(() => {
    if (drawer) {
      drawerRef.current?.querySelector('a[href], button:not([disabled])')?.focus();
    } else if (drawerWasOpen.current) {
      const active = document.activeElement;
      if (!active || active === document.body || drawerRef.current?.contains(active)) menuButtonRef.current?.focus();
    }
    drawerWasOpen.current = drawer;
  }, [drawer]);

  // The drawer only exists below lg: close it if the window grows past that, or the page stays inert.
  useEffect(() => {
    const wide = window.matchMedia?.('(min-width: 64rem)');
    if (!wide) return undefined;
    const onChange = () => wide.matches && setDrawer(false);
    wide.addEventListener?.('change', onChange);
    return () => wide.removeEventListener?.('change', onChange);
  }, []);

  // the workspace light: follows the pointer, settles back to the top corner when it leaves
  useEffect(() => {
    const el = mainRef.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame = 0;
    const onMove = (event) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect();
        el.style.setProperty('--spot-x', `${event.clientX - box.left}px`);
        el.style.setProperty('--spot-y', `${event.clientY - box.top + el.scrollTop}px`);
      });
    };
    el.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div className="flex min-h-dvh bg-canvas text-fg">
      <a
        href="#admin-main"
        inert={drawer || undefined}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface-raised focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      {/* sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-line bg-[color-mix(in_oklab,var(--surface)_70%,var(--canvas))] p-4 lg:block">
        <SideNav />
      </aside>

      {/* drawer (phones and tablets) */}
      <div
        className={cn('fixed inset-0 z-40 lg:hidden', drawer ? 'pointer-events-auto' : 'pointer-events-none')}
        inert={drawer ? undefined : true}
      >
        <div
          aria-hidden="true"
          onClick={() => setDrawer(false)}
          className={cn(
            'absolute inset-0 bg-canvas/70 backdrop-blur-sm transition-opacity duration-300',
            drawer ? 'opacity-100' : 'opacity-0'
          )}
        />
        <aside
          id="admin-drawer"
          ref={drawerRef}
          aria-label="Dashboard menu"
          className={cn(
            'absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-surface p-4 shadow-frame transition-transform duration-300 ease-gallery',
            drawer ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <SideNav onNavigate={() => setDrawer(false)} />
        </aside>
      </div>

      {/* while the drawer is open, the page behind it can't be tabbed to or read */}
      <div className="flex min-w-0 flex-1 flex-col" inert={drawer || undefined}>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setDrawer(true)}
            aria-expanded={drawer}
            aria-controls="admin-drawer"
            className="-ml-2 inline-flex size-10 items-center justify-center rounded-full text-fg-muted hover:bg-hover hover:text-fg lg:hidden"
            aria-label="Open the dashboard menu"
          >
            <Icon name="menu" />
          </button>
          <p className="truncate font-display text-xl text-fg">{title}</p>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('artbid:search'))}
            className="ml-auto inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm text-fg-subtle transition-colors hover:border-line-strong hover:text-fg sm:w-64"
            aria-label="Search the dashboard"
          >
            <Icon name="search" className="size-4" />
            <span className="hidden flex-1 text-left sm:inline">Search…</span>
            <kbd className="hidden rounded border border-line px-1.5 py-px text-[0.6875rem] sm:inline">{SHORTCUT}</kbd>
          </button>
          <LiveDot />
        </header>

        <main
          id="admin-main"
          ref={mainRef}
          className="relative flex-1 px-4 py-8 sm:px-6 lg:px-10 [background:radial-gradient(600px_circle_at_var(--spot-x,85%)_var(--spot-y,0px),var(--accent-soft),transparent_70%)]"
        >
          <div key={location.pathname} className="mx-auto w-full max-w-7xl motion-safe:animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>
      <RouteProgress />
      <PanelHost />
      <CommandPalette />
      <VaultDoor />
    </div>
  );
}
