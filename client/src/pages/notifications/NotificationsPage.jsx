import { useNavigate, useSearchParams } from 'react-router';
import { useNotifications } from '@/context/NotificationContext';
import { usePagedList } from '@/hooks/usePagedList';
import { notificationsApi } from '@/features/notifications/api';
import { NotificationItem } from '@/features/notifications/NotificationItem';
import { Button, EmptyState, SectionHeading, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';

function dayLabel(date) {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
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

export default function NotificationsPage() {
  const { unreadCount, markRead, markAllRead, version } = useNotifications();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const unreadOnly = params.get('filter') === 'unread';

  const list = usePagedList(
    (page, signal) => notificationsApi.list({ page, limit: 20, ...(unreadOnly && { unread: 'true' }) }, signal),
    [unreadOnly, version]
  );

  function openNotification(notification) {
    if (!notification.readAt) {
      list.updateItem(notification.id, (n) => ({ ...n, readAt: new Date().toISOString() }));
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
      <SectionHeading
        as="h1"
        eyebrow="Inbox"
        title="Notifications"
        description="Bids, wins and auction results, all in one place."
        action={
          unreadCount > 0 && (
            <Button variant="secondary" onClick={markAllRead}>
              Mark all as read
            </Button>
          )
        }
      />

      <div className="flex gap-2" role="group" aria-label="Filter notifications">
        {tabs.map((tab) => {
          const active = (tab.id === 'unread') === unreadOnly;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setParams(tab.id === 'unread' ? { filter: 'unread' } : {}, { replace: true })}
              className={cn(
                'rounded-full border px-5 py-2 text-sm tabular-nums transition-colors duration-200',
                active
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line-strong text-fg-muted hover:border-fg-subtle hover:text-fg'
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
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : list.status === 'error' && !list.items.length ? (
        <EmptyState
          title="We couldn't load your notifications"
          description={list.error?.message}
          action={<Button variant="outline" onClick={list.reload}>Try again</Button>}
        />
      ) : !list.items.length ? (
        <EmptyState
          title={unreadOnly ? "You're all caught up" : 'No notifications yet'}
          description={unreadOnly ? 'Nothing unread right now.' : "When you bid, win or sell, you'll hear about it here."}
        />
      ) : (
        <div className="space-y-8">
          {groupByDay(list.items).map((group) => (
            <section key={group.label} className="space-y-3">
              <h2 className="eyebrow text-fg-subtle">{group.label}</h2>
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {group.items.map((notification) => (
                  <NotificationItem key={notification.id} notification={notification} onOpen={openNotification} />
                ))}
              </div>
            </section>
          ))}
          {list.hasMore && (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={list.loadMore} loading={list.status === 'loading-more'}>
                Load more
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
