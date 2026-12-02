import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { useToast } from '@/context/ToastContext';
import { AuctionStatusBadge, Badge, Button, Skeleton } from '@/components/ui';
import { formatDateTime, formatPrice } from '@/lib/format';
import { adminApi } from '@/features/admin/api';
import { usePanel } from '@/features/admin/panels';
import { Icon } from '@/features/admin/icons';
import { ReasonDialog, SearchBox, Tabs, Thumb } from '@/features/admin/components';
import { DataTable, PageHeader, PaymentBadge, Toolbar, useQueryFilter, useReloadOn } from '@/features/admin/listing';
import { TimelineHelix, useCan3D } from '@/features/admin/Pages3D';
import { useAsync } from '@/hooks/useAsync';

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'live', label: 'Live' },
  { value: 'scheduled', label: 'Upcoming' },
  { value: 'ended', label: 'Ended' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'overdue', label: 'Overdue' },
];

const COLUMNS = [
  { key: 'lot', label: 'Lot' },
  { key: 'status', label: 'Status' },
  { key: 'price', label: 'Price', className: 'text-right' },
  { key: 'bids', label: 'Bids', className: 'text-right' },
  { key: 'leader', label: 'Leader / winner' },
  { key: 'when', label: 'Ends' },
  { key: 'payment', label: 'Payment' },
  { key: 'actions', label: '', className: 'text-right' },
];

/** /admin/auctions — every auction, with a way to stop one that shouldn't run. */
export default function AdminAuctionsPage() {
  usePageMeta({ title: 'Auctions' });
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const overdue = params.get('overdue') === 'true';
  const status = overdue ? '' : (params.get('status') ?? '');
  const tab = overdue ? 'overdue' : status;
  const [view, setView] = useQueryFilter('view', 'table');
  const can3D = useCan3D(768);
  const timeline = useAsync(
    (signal) => (view === 'timeline' && can3D ? adminApi.timeline(signal) : Promise.resolve(null)),
    [view, can3D]
  );
  const setTab = (value) =>
    setParams(
      (current) => {
        const out = new URLSearchParams(current);
        out.delete('status');
        out.delete('overdue');
        if (value === 'overdue') out.set('overdue', 'true');
        else if (value) out.set('status', value);
        return out;
      },
      { replace: true }
    );
  const [q, setQ] = useQueryFilter('q');
  const { open } = usePanel();
  const [cancelling, setCancelling] = useState(null);
  const [reminding, setReminding] = useState(false);
  const list = usePagedList(
    (page, signal) => adminApi.auctions({ status, overdue: overdue || undefined, q, page, limit: 20 }, signal),
    [status, overdue, q]
  );
  useReloadOn('auctions', list.reload);
  const counts = list.meta?.counts ?? {};
  const all = ['scheduled', 'live', 'ended', 'cancelled'].reduce((sum, k) => sum + (counts[k] ?? 0), 0);

  async function remindAll() {
    setReminding(true);
    try {
      const { sent } = await adminApi.remindOverdue();
      toast.show({
        tone: 'success',
        title: sent ? `Reminded ${sent} winner${sent === 1 ? '' : 's'}` : 'No overdue winners to remind',
      });
      list.reload();
    } catch (err) {
      toast.show({ tone: 'danger', title: err?.message || 'Reminders could not be sent' });
    } finally {
      setReminding(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Manage"
        title="Auctions"
        description="Every auction on ArtBid. Click a row for its bid timeline and payment. Cancel one that breaks the rules; remind winners who haven't paid, or offer an overdue lot to the runner‑up."
      >
        <div className="flex flex-wrap gap-2">
          {overdue && list.items.length > 0 && (
            <Button size="sm" variant="outline" loading={reminding} onClick={remindAll}>
              <Icon name="messages" className="size-4" /> Remind all overdue
            </Button>
          )}
          <Button
            as="a"
            href={adminApi.exportUrl('auctions', { status, overdue: overdue ? 'true' : undefined })}
            size="sm"
            variant="secondary"
            download
          >
            Export CSV
          </Button>
        </div>
      </PageHeader>
      <Toolbar>
        <Tabs
          label="Filter by status"
          value={tab}
          onChange={setTab}
          options={STATUSES.map((s) => ({ ...s, count: s.value ? (counts[s.value] ?? 0) : all || undefined }))}
        />
        <div className="flex flex-wrap items-center gap-2">
          {can3D && (
            <Tabs
              label="View"
              value={view}
              onChange={setView}
              options={[
                { value: 'table', label: 'Table' },
                { value: 'timeline', label: 'Timeline' },
              ]}
            />
          )}
          {view !== 'timeline' && (
            <SearchBox value={q} onChange={setQ} placeholder="Search by artwork title" label="Search auctions" />
          )}
        </div>
      </Toolbar>

      {view === 'timeline' && can3D ? (
        timeline.data ? (
          <TimelineHelix data={timeline.data} filter={tab || 'all'} />
        ) : (
          <Skeleton className="h-[520px] rounded-xl" />
        )
      ) : (
        <DataTable
          list={list}
          columns={COLUMNS}
          empty={overdue ? 'No overdue payments. Every winner has paid on time.' : 'No auctions match.'}
          onRowClick={(a) => open('auction', a.id)}
          row={(a) => [
            <span key="lot" className="group flex items-center gap-3">
              <Thumb image={a.image} />
              <span className="min-w-0">
                <span className="block max-w-56 truncate text-fg group-hover:text-accent">{a.title}</span>
                <span className="block text-xs text-fg-subtle">
                  {a.artist}
                  {a.artworkHidden && (
                    <Badge tone="warning" className="ml-2">
                      Hidden
                    </Badge>
                  )}
                </span>
              </span>
            </span>,
            <span key="s">
              <AuctionStatusBadge status={a.status} />
              {a.status === 'cancelled' && a.cancelledBy === 'admin' && (
                <span className="mt-1 block max-w-40 truncate text-xs text-fg-subtle" title={a.cancelReason}>
                  By an admin: {a.cancelReason}
                </span>
              )}
            </span>,
            <span key="p" className="tabular-nums text-fg">
              {formatPrice(a.currentPrice)}
            </span>,
            <span key="b" className="tabular-nums">
              {a.bidCount}
            </span>,
            <span key="l" className="text-fg-muted">
              {a.leader ?? '—'}
            </span>,
            <span key="w" className="whitespace-nowrap text-xs text-fg-muted">
              {formatDateTime(a.status === 'scheduled' ? a.startTime : a.endTime)}
              {a.status === 'scheduled' && <span className="block text-fg-subtle">opens</span>}
            </span>,
            a.overdue ? (
              <Badge key="pay" tone="danger">
                Overdue
              </Badge>
            ) : (
              <span key="pay">
                {a.status !== 'ended' ? null : a.leader ? (
                  // lots won before payments were tracked can still be paid: they're awaiting too
                  <PaymentBadge status={a.paymentStatus === 'none' ? 'awaiting' : a.paymentStatus} />
                ) : (
                  <span className="text-xs text-fg-subtle">No sale</span>
                )}
              </span>
            ),
            ['scheduled', 'live'].includes(a.status) ? (
              <Button key="x" size="sm" variant="ghost-danger" onClick={() => setCancelling(a)}>
                Cancel
              </Button>
            ) : null,
          ]}
        />
      )}

      <ReasonDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        title={cancelling?.status === 'live' ? 'Stop this live auction?' : 'Cancel this auction?'}
        description={
          cancelling
            ? `"${cancelling.title}" by ${cancelling.artist}.${cancelling.bidCount ? ` Its ${cancelling.bidCount} bid${cancelling.bidCount === 1 ? '' : 's'} won't count and no one wins it.` : ''} The artist and every bidder are told why.`
            : ''
        }
        reasonHint="Sent to the artist and kept in the action log."
        confirmLabel="Cancel auction"
        onConfirm={async ({ reason }) => {
          const result = await adminApi.cancelAuction(cancelling.id, reason);
          list.updateItem(cancelling.id, (item) => ({ ...item, ...result }));
          toast.show({ tone: 'success', title: 'Auction cancelled', message: 'The artist and bidders have been told.' });
        }}
      />
    </div>
  );
}
