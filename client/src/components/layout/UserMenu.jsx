import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { paths } from '@/routes/paths';
import { roleLabel } from '@/lib/roles';
import { Avatar, Badge } from '@/components/ui';
import { cn } from '@/lib/cn';

const itemClass = ({ isActive }) =>
  cn(
    'block rounded-md px-3 py-2 text-sm transition-colors duration-150',
    isActive ? 'bg-accent-soft text-accent' : 'text-fg-muted hover:bg-hover hover:text-fg'
  );

export function UserMenu() {
  const { user, artistProfile, isArtist, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const items = isAdmin
    ? [
        { to: paths.admin, label: 'Dashboard' },
        { to: paths.notifications, label: 'Notifications' },
      ]
    : isArtist
    ? [
        { to: paths.studio, label: 'Studio' },
        ...(artistProfile ? [{ to: paths.artist(artistProfile.slug), label: 'Public profile' }] : []),
        { to: paths.notifications, label: 'Notifications' },
      ]
    : [
        { to: paths.myBids, label: 'My bids' },
        { to: paths.notifications, label: 'Notifications' },
      ];

  async function handleLogout() {
    setOpen(false);
    await logout();
    navigate(paths.home);
  }

  const firstName = user.name.split(' ')[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="user-menu-panel"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 transition-colors duration-200 hover:bg-hover"
      >
        <Avatar name={user.name} src={user.avatarUrl} />
        <span className="text-sm text-fg">{firstName}</span>
        <svg viewBox="0 0 20 20" className={cn('size-4 text-fg-subtle transition-transform duration-200', open && 'rotate-180')} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
        </svg>
      </button>

      {open && (
        // Disclosure pattern (button + panel of links): no ARIA "menu" role, since that
        // promises arrow-key navigation; Tab moves through the links as on any page.
        <div
          id="user-menu-panel"
          className="absolute right-0 z-50 mt-2 w-64 origin-top-right rounded-xl border border-line bg-surface-raised p-1.5 shadow-frame motion-safe:animate-scale-in"
        >
          <div className="flex items-center gap-3 border-b border-line px-3 py-3">
            <Avatar name={user.name} src={user.avatarUrl} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg">{user.name}</p>
              <p className="truncate text-xs text-fg-subtle">{user.email}</p>
              <Badge tone="accent" className="mt-1.5">
                {roleLabel(user.role)}
              </Badge>
            </div>
          </div>
          <div className="py-1.5">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} className={itemClass} onClick={() => setOpen(false)}>
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="border-t border-line pt-1.5">
            <button
              type="button"
             
              onClick={handleLogout}
              className="block w-full rounded-md px-3 py-2 text-left text-sm text-fg-muted transition-colors hover:bg-hover hover:text-fg"
            >
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
