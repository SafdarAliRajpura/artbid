import { useState } from 'react';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { useToast } from '@/context/ToastContext';
import { Badge, Button, LoadMore, Skeleton } from '@/components/ui';
import { formatDateTime, formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';
import { adminApi } from '@/features/admin/api';
import { LoadError, Tabs } from '@/features/admin/components';
import { errorMessage } from '@/lib/errors';
import { Icon } from '@/features/admin/icons';
import { PageHeader, Toolbar, useQueryFilter } from '@/features/admin/listing';

const TABS = [
  { value: 'open', label: 'Open' },
  { value: 'handled', label: 'Handled' },
  { value: 'all', label: 'All' },
];

const DELIVERY = {
  emailed: { tone: 'success', label: 'Emailed to the inbox' },
  email_failed: { tone: 'danger', label: "Email didn't send" },
  no_inbox: { tone: 'warning', label: 'Saved only (no inbox set)' },
  new: { tone: 'neutral', label: 'Sending…' },
};

const replyHref = (m) =>
  `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: your message to ArtBid (${m.topicLabel})`)}&body=${encodeURIComponent(`Hi ${m.name.split(' ')[0]},\n\n`)}`;

/** /admin/messages — the contact form's inbox: reply by email, then mark it handled. */
export default function AdminMessagesPage() {
  usePageMeta({ title: 'Messages' });
  const toast = useToast();
  const [state, setState] = useQueryFilter('state', 'open');
  const [busy, setBusy] = useState(null);
  const list = usePagedList(
    (page, signal, cursor) => adminApi.messages({ state, page, limit: 20, ...cursor }, signal),
    [state]
  );

  async function toggle(m) {
    setBusy(m.id);
    try {
      const result = await adminApi.setMessageHandled(m.id, !m.handledAt);
      if (state === 'all') list.updateItem(m.id, (item) => ({ ...item, ...result }));
      else list.removeItem(m.id);
      // the "Open" tab count follows: one fewer when handled, one more when moved back
      list.patchMeta((meta) => ({ ...meta, open: Math.max(0, (meta.open ?? 0) + (result.handledAt ? -1 : 1)) }));
      toast.show({ tone: 'success', title: result.handledAt ? 'Marked handled' : 'Moved back to open' });
    } catch (err) {
      toast.show({ tone: 'danger', title: errorMessage(err, 'That didn’t work. Please try again.') });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Support"
        title="Messages"
        description="What people sent through the contact form. Reply by email, then mark it handled so the team knows it's done."
      />
      <Toolbar>
        <Tabs
          label="Filter"
          value={state}
          onChange={setState}
          options={TABS.map((t) => ({ ...t, count: t.value === 'open' ? (list.meta?.open ?? undefined) : undefined }))}
        />
      </Toolbar>

      {list.status === 'loading' && !list.items.length ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : list.status === 'error' && !list.items.length ? (
        <LoadError error={list.error} fallback="Couldn't load the messages." onRetry={list.reload} />
      ) : !list.items.length ? (
        <div className="rounded-xl border border-dashed border-line-strong px-6 py-14 text-center">
          <Icon name="check" className="mx-auto size-10 text-success" />
          <p className="mt-3 font-display text-2xl text-fg">{state === 'open' ? 'Inbox zero' : 'Nothing here'}</p>
          <p className="mt-1 text-fg-muted">{state === 'open' ? 'Every message has been handled.' : 'No messages match.'}</p>
        </div>
      ) : (
        <>
          <ul className="space-y-3" data-reveal-stagger>
            {list.items.map((m) => {
              const delivery = DELIVERY[m.delivery] ?? DELIVERY.new;
              return (
                <li
                  key={m.id}
                  className={cn(
                    'rounded-xl border bg-surface p-5 shadow-card transition-colors',
                    m.handledAt ? 'border-line opacity-80' : 'border-line-strong'
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-fg">
                        {m.name}{' '}
                        <a href={`mailto:${m.email}`} className="break-all text-sm text-fg-subtle hover:text-accent">
                          {m.email}
                        </a>
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
                        <Badge tone="accent">{m.topicLabel}</Badge>
                        {m.account && <Badge>{m.account.role === 'artist' ? 'Artist account' : 'Collector account'}</Badge>}
                        <span title={formatDateTime(m.createdAt)}>{formatRelative(m.createdAt)}</span>
                      </div>
                    </div>
                    <Badge tone={delivery.tone}>{delivery.label}</Badge>
                  </div>
                  {m.reference && (
                    <p className="mt-3 break-words text-xs text-fg-muted">
                      Reference: <code className="break-all text-fg">{m.reference}</code>
                    </p>
                  )}
                  <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-fg">{m.message}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button as="a" href={replyHref(m)} size="sm" variant="outline">
                      Reply by email
                    </Button>
                    <Button size="sm" variant="ghost" loading={busy === m.id} onClick={() => toggle(m)}>
                      <Icon name={m.handledAt ? 'undo' : 'check'} className="size-4" />
                      {m.handledAt ? 'Reopen' : 'Mark handled'}
                    </Button>
                    {m.handledAt && (
                      <span className="text-xs text-fg-subtle">
                        Handled by {m.handledBy ?? 'an admin'} {formatRelative(m.handledAt)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <LoadMore list={list} />
        </>
      )}
    </div>
  );
}
