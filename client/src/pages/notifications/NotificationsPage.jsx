import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useNotifications } from '@/context/NotificationContext';
import { usePagedList } from '@/hooks/usePagedList';
import { notificationsApi } from '@/features/notifications/api';
import { ICONS, TYPE_META } from '@/features/notifications/NotificationItem';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Button, EmptyState, LoadMore, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatRelative, LOCALE } from '@/lib/format';

function dayLabel(date) {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function groupByDay(items) {
  const groups = [];
  for (const item of items) {
    const label = dayLabel(item.createdAt);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/** One event on the timeline: its icon sits on the rail, the card carries the words. */
function TimelineEntry({ notification, onOpen, index }) {
  const meta = TYPE_META[notification.type] ?? TYPE_META.system;
  const unread = !notification.readAt;
  return (
    <li className="relative pl-14 motion-safe:animate-fade-up" style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}>
      <span
        className={cn(
          'absolute left-0 top-3 inline-flex size-10 items-center justify-center rounded-full ring-4 ring-canvas',
          meta.tone,
          // the tones are translucent, so give the rail dot an opaque base
          'before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-surface'
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-[1.125rem]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d={ICONS[meta.icon]} />
        </svg>
      </span>
      <button
        type="button"
        onClick={() => onOpen(notification)}
        className={cn(
          'group block w-full rounded-2xl border p-4 text-left transition-[border-color,background-color,transform] duration-200 ease-gallery hover:-translate-y-0.5 sm:p-5',
          unread ? 'border-accent/40 bg-accent-soft/50 hover:border-accent' : 'border-line bg-surface hover:border-line-strong'
        )}
      >
        <span className="flex items-start justify-between gap-4">
          <span className={cn('text-[0.9375rem]', unread ? 'font-medium text-fg' : 'text-fg-muted')}>{notification.title}</span>
          <span className="flex shrink-0 items-center gap-2 text-xs text-fg-subtle">
            {formatRelative(notification.createdAt)}
            {unread && (
              <span className="size-2 rounded-full bg-accent">
                <span className="sr-only">Unread</span>
              </span>
            )}
          </span>
        </span>
        {notification.message && <span className="mt-1 block text-sm text-fg-muted">{notification.message}</span>}
        {notification.link && (
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent opacity-80 transition-opacity group-hover:opacity-100">
            Open{' '}
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </span>
        )}
      </button>
    </li>
  );
}

export default function NotificationsPage() {
  usePageMeta({ title: 'Notifications' });
  const { unreadCount, markRead, markAllRead, lastEvent } = useNotifications();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const unreadOnly = params.get('filter') === 'unread';

  const list = usePagedList(
    (page, signal, cursor) =>
      notificationsApi.list({ page, limit: 20, ...cursor, ...(unreadOnly && { unread: 'true' }) }, signal),
    [unreadOnly]
  );

  // Patch the loaded list in place when something changes elsewhere (socket, "mark all read")
  const { prependItem, removeItem, setAllItems } = list;
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.kind === 'new') {
      if (lastEvent.replacesId) removeItem(lastEvent.replacesId);
      prependItem(lastEvent.notification);
    } else if (lastEvent.kind === 'allRead') {
      setAllItems((items) => (unreadOnly ? [] : items.map((n) => (n.readAt ? n : { ...n, readAt: lastEvent.readAt }))));
    }
    // Only react to new events, not to filter changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastEvent]);

  function openNotification(notification) {
    if (!notification.readAt) {
      list.updateItem(notification.id, (n) => ({
        ...n,
        readAt: new Date().toISOString(),
      }));
      markRead(notification);
    }
    if (notification.link) navigate(notification.link);
  }

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: `Unread${unreadCount ? ` · ${unreadCount}` : ''}` },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <header
        data-theme="night"
        className="relative isolate overflow-hidden rounded-3xl border border-line bg-canvas p-6 text-fg sm:p-8"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(55%_120%_at_0%_0%,rgb(201_162_77/0.16),transparent_70%)]"
        />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow text-accent">Inbox</p>
            <h1 className="mt-3 text-display-md">Notifications</h1>
            <p className="mt-2 text-fg-muted">
              {unreadCount > 0 ? (
                <>
                  <span className="font-medium text-fg tabular-nums">{unreadCount}</span> unread · bids, wins and results
                </>
              ) : (
                "You're all caught up. Bids, wins and results land here."
              )}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button variant="secondary" onClick={markAllRead}>
              Mark all as read
            </Button>
          )}
        </div>
      </header>

      <div className="inline-flex rounded-full border border-line-strong p-1" role="group" aria-label="Filter notifications">
        {tabs.map((tab) => {
          const active = (tab.id === 'unread') === unreadOnly;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() =>
                setParams(tab.id === 'unread' ? { filter: 'unread' } : {}, {
                  replace: true,
                })
              }
              className={cn(
                'rounded-full px-5 py-2 text-sm tabular-nums transition-colors duration-200',
                active ? 'bg-fg text-canvas' : 'text-fg-muted hover:text-fg'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {list.status === 'loading' ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : list.status === 'error' && !list.items.length ? (
        <EmptyState
          title="We couldn't load your notifications"
          description={list.error?.message}
          action={
            <Button variant="outline" onClick={list.reload}>
              Try again
            </Button>
          }
        />
      ) : !list.items.length ? (
        <EmptyState
          title={unreadOnly ? "You're all caught up" : 'No notifications yet'}
          description={unreadOnly ? 'Nothing unread right now.' : "When you bid, win or sell, you'll hear about it here."}
        />
      ) : (
        <div className="space-y-10">
          {groupByDay(list.items).map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h2 className="eyebrow sticky top-20 z-10 -mx-2 mb-4 inline-block rounded-full bg-canvas/90 px-3 py-1 text-fg-subtle backdrop-blur">
                {group.label}
              </h2>
              <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-5 before:top-6 before:w-px before:bg-line-strong">
                {group.items.map((notification, i) => (
                  <TimelineEntry key={notification.id} notification={notification} onOpen={openNotification} index={i} />
                ))}
              </ol>
            </section>
          ))}
          <LoadMore list={list} />
        </div>
      )}
    </div>
  );
}
