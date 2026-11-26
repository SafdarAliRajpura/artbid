import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useNotifications } from '@/context/NotificationContext';
import { useDismiss } from '@/hooks/useDismiss';
import { NotificationItem } from '@/features/notifications/NotificationItem';
import { Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';

export function NotificationBell() {
  const { unreadCount, recent, recentStatus, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(containerRef, open, close, buttonRef);

  function openNotification(notification) {
    markRead(notification);
    setOpen(false);
    if (notification.link) navigate(notification.link);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="notification-panel"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex size-10 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-white/5 hover:text-fg"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2a2 2 0 01-.6 1.4L4 17h5m6 0a3 3 0 11-6 0"
          />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.625rem] font-semibold tabular-nums text-accent-fg">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div id="notification-panel" className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-xl border border-line bg-surface-raised shadow-frame motion-safe:animate-scale-in">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-display text-lg">Notifications</p>
            {unreadCount > 0 && (
              <button type="button" onClick={markAllRead} className="text-xs text-accent underline-offset-4 hover:underline">
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-line overflow-y-auto">
            {recentStatus === 'loading' ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : recent.length ? (
              recent.map((notification) => (
                <NotificationItem key={notification.id} notification={notification} onOpen={openNotification} compact />
              ))
            ) : (
              <p className="px-4 py-10 text-center text-sm text-fg-subtle">You're all caught up.</p>
            )}
          </div>

          <div className="border-t border-line p-2">
            <Link
              to={paths.notifications}
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-center text-sm text-fg-muted transition-colors hover:bg-white/5 hover:text-fg"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
