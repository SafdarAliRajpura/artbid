import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/context/NotificationContext';
import { Avatar, Button } from '@/components/ui';
import { Icon } from '@/features/admin/icons';
import { paths } from '@/routes/paths';
import { roleLabel, ROLES } from '@/lib/roles';
import { cn } from '@/lib/cn';
import { navFor } from './nav';

const sideLink = ({ isActive }) =>
  cn(
    'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-200',
    isActive ? 'bg-accent-soft text-accent' : 'text-fg-muted hover:bg-hover hover:text-fg'
  );

const stripLink = ({ isActive }) =>
  cn(
    // relative keeps the unread count's screen-reader text inside the strip; without it that
    // text is placed against the page and widens it on phones
    'relative inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm transition-colors duration-200',
    isActive ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line text-fg-muted hover:border-line-strong hover:text-fg'
  );

function UnreadCount({ count, className }) {
  if (!count) return null;
  return (
    <span className={cn('rounded-full bg-accent px-1.5 text-2xs font-semibold tabular-nums leading-5 text-accent-fg', className)}>
      {count > 99 ? '99+' : count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

/**
 * A member's dashboard: the site's header and footer stay, with the dashboard's sections in a
 * side menu on wide screens and a sideways strip of tabs on phones. Moving between sections
 * keeps the menu still; only the page settles in. Admins have their own dashboard, so the
 * pages they share with members (notifications, account) show here without a menu.
 */
export default function DashboardLayout() {
  const { user, artistProfile } = useAuth();
  const { unreadCount } = useNotifications();
  const { pathname } = useLocation();
  const stripRef = useRef(null);
  const nav = navFor(user.role);

  // keep the current tab in view on phones (the strip scrolls sideways). Only the strip moves, so
  // the page never jumps; it runs again when the unread count arrives, since that widens a tab.
  useEffect(() => {
    const strip = stripRef.current;
    const active = strip?.querySelector('[aria-current="page"]');
    if (!active || !strip.scrollTo) return;
    const box = strip.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    strip.scrollTo({ left: strip.scrollLeft + tab.left - box.left - (box.width - tab.width) / 2 });
  }, [pathname, unreadCount]);

  if (!nav) return <Outlet />;

  const isArtist = user.role === ROLES.ARTIST;
  const name = isArtist ? artistProfile?.displayName || user.name : user.name;
  const avatar = isArtist ? artistProfile?.avatarUrl || user.avatarUrl : user.avatarUrl;

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 xl:gap-14">
      <aside className="hidden lg:block">
        <div className="sticky top-24 space-y-6">
          <div className="flex items-center gap-3 px-1">
            <Avatar name={name} src={avatar} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-medium text-fg" title={name}>
                {name}
              </p>
              <p className="text-xs text-fg-subtle">{isArtist ? 'Artist dashboard' : `${roleLabel(user.role)} dashboard`}</p>
            </div>
          </div>

          <nav aria-label="Dashboard" className="space-y-1">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={sideLink}>
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-accent transition-transform duration-300 ease-gallery',
                        isActive ? 'scale-y-100' : 'scale-y-0'
                      )}
                    />
                    <Icon name={item.icon} className="size-[1.15rem] shrink-0" />
                    <span className="flex-1">{item.label}</span>
                    {item.unread && <UnreadCount count={unreadCount} />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="space-y-2 border-t border-line pt-5">
            {isArtist ? (
              <>
                <Button as={Link} to={paths.studioNewArtwork} size="sm" className="w-full">
                  Upload artwork
                </Button>
                {artistProfile?.slug && (
                  <Button as={Link} to={paths.artist(artistProfile.slug)} size="sm" variant="ghost" className="w-full">
                    View public profile
                  </Button>
                )}
              </>
            ) : (
              <Button as={Link} to={paths.auctions} size="sm" variant="outline" className="w-full">
                Browse auctions
              </Button>
            )}
          </div>
        </div>
      </aside>

      {/* phones and tablets: the same sections as a sideways strip */}
      <nav
        ref={stripRef}
        aria-label="Dashboard"
        className="scroll-fade-x -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden"
      >
        {nav.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={stripLink}>
            <Icon name={item.icon} className="size-4" />
            {item.label}
            {item.unread && <UnreadCount count={unreadCount} />}
          </NavLink>
        ))}
      </nav>

      <div key={pathname} className="min-w-0 motion-safe:animate-page-in">
        <Outlet />
      </div>
    </div>
  );
}
