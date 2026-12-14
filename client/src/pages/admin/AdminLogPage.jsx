import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { Avatar, LoadMore, Skeleton } from '@/components/ui';
import { LoadError } from '@/features/admin/components';
import { formatDateTime, formatRelative } from '@/lib/format';
import { adminApi } from '@/features/admin/api';
import { Icon } from '@/features/admin/icons';
import { PageHeader } from '@/features/admin/listing';

const ICONS = {
  'user.deactivated': 'ban',
  'user.reactivated': 'check',
  'auction.cancelled': 'hammer',
  'artwork.hidden': 'eyeOff',
  'artwork.shown': 'eye',
  'payment.refunded': 'undo',
  'message.handled': 'check',
  'message.reopened': 'messages',
  'artist.verified': 'check',
  'artist.unverified': 'close',
  'homepage.updated': 'site',
  'announcement.posted': 'messages',
  'announcement.removed': 'close',
  'payment.reminded': 'mail',
  'lot.passed_to_runner_up': 'bid',
};

/** /admin/log — every change an admin made: who, what, when and why. It can't be edited. */
export default function AdminLogPage() {
  usePageMeta({ title: 'Action log' });
  const list = usePagedList((page, signal, cursor) => adminApi.log({ page, limit: 30, ...cursor }, signal), []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Accountability"
        title="Action log"
        description="Every change made from this dashboard, with who made it and why. Entries can't be edited or deleted."
      />
      {list.status === 'loading' && !list.items.length ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : list.status === 'error' && !list.items.length ? (
        <LoadError error={list.error} fallback="Couldn't load the log." onRetry={list.reload} />
      ) : !list.items.length ? (
        <p className="rounded-xl border border-dashed border-line-strong px-6 py-14 text-center text-fg-muted">
          Nothing yet. Changes you make here will be listed.
        </p>
      ) : (
        <>
          <ol
            className="relative space-y-3 before:absolute before:bottom-2 before:left-[1.15rem] before:top-2 before:w-px before:bg-line"
            data-reveal-stagger
          >
            {list.items.map((entry) => (
              <li key={entry.id} className="relative flex gap-4">
                <span className="relative z-10 inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-accent">
                  <Icon name={ICONS[entry.action] ?? 'shield'} className="size-4" />
                </span>
                <div className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Avatar name={entry.admin?.name ?? 'Admin'} src={entry.admin?.avatarUrl} size="sm" />
                    <p className="text-sm text-fg">
                      <span className="font-medium">{entry.admin?.name ?? 'An admin'}</span> {entry.summary}
                    </p>
                    <time
                      dateTime={entry.createdAt}
                      title={formatDateTime(entry.createdAt)}
                      className="ml-auto text-xs text-fg-subtle"
                    >
                      {formatRelative(entry.createdAt)}
                    </time>
                  </div>
                  {entry.reason && <p className="mt-2 text-sm text-fg-muted">“{entry.reason}”</p>}
                </div>
              </li>
            ))}
          </ol>
          <LoadMore list={list} />
        </>
      )}
    </div>
  );
}
