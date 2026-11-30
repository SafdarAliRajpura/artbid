import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';

export const ICONS = {
  down: 'M7 7l10 10M17 9v8H9',
  up: 'M7 17L17 7M9 7h8v8',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z',
  close: 'M7 7l10 10M17 7L7 17',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  info: 'M12 8h.01M11 12h1v4h1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  check: 'M5 12.5l4.5 4.5L19 7',
};

export const TYPE_META = {
  outbid: { icon: 'down', tone: 'bg-danger/10 text-danger' },
  new_bid: { icon: 'up', tone: 'bg-accent-soft text-accent' },
  auction_won: { icon: 'star', tone: 'bg-accent-soft text-accent' },
  auction_sold: { icon: 'up', tone: 'bg-success/10 text-success' },
  auction_lost: { icon: 'close', tone: 'bg-hover text-fg-muted' },
  auction_unsold: { icon: 'close', tone: 'bg-hover text-fg-muted' },
  auction_started: { icon: 'clock', tone: 'bg-live/10 text-live' },
  payment_received: { icon: 'check', tone: 'bg-success/10 text-success' },
  sale_paid: { icon: 'check', tone: 'bg-success/10 text-success' },
  system: { icon: 'info', tone: 'bg-info/10 text-info' },
};

export function NotificationItem({ notification, onOpen, compact = false }) {
  const meta = TYPE_META[notification.type] ?? TYPE_META.system;
  const unread = !notification.readAt;

  return (
    <button
      type="button"
      onClick={() => onOpen(notification)}
      className={cn(
        'flex w-full items-start gap-3 text-left transition-colors hover:bg-hover',
        compact ? 'px-4 py-3' : 'px-5 py-4',
        unread && 'bg-accent-soft/40'
      )}
    >
      <span className={cn('mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full', meta.tone)}>
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d={ICONS[meta.icon]} />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm', unread ? 'font-medium text-fg' : 'text-fg-muted')}>{notification.title}</span>
        <span className={cn('mt-0.5 block text-sm text-fg-muted', compact && 'line-clamp-2')}>{notification.message}</span>
        <span className="mt-1 block text-xs text-fg-subtle">{formatRelative(notification.createdAt)}</span>
      </span>
      {unread && (
        <span className="mt-2 size-2 shrink-0 rounded-full bg-accent">
          <span className="sr-only">Unread</span>
        </span>
      )}
    </button>
  );
}
