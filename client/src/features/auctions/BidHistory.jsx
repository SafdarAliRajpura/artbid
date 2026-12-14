import { Avatar, Badge, Button, Card, EmptyState, LoadMore, Price, Skeleton } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { displayBidder } from '@/lib/names';
import { formatDateTime, formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';

function LeadBadge({ status }) {
  // a cancelled auction has no leader and no winner
  if (status === 'cancelled') return null;
  return <Badge tone={status === 'ended' ? 'success' : 'accent'}>{status === 'ended' ? 'Winner' : 'Leading'}</Badge>;
}

/**
 * Which bid wears the badge: the top bid while the auction runs, the winning bid once it ends.
 * They differ when an unpaid winner's lot was passed on to the runner-up.
 */
export function leadBidId(bids, status, winningBid) {
  if (status === 'cancelled') return null;
  if (status === 'ended' && winningBid) return typeof winningBid === 'object' ? winningBid.id : winningBid;
  return bids[0]?.id ?? null;
}

/** Compact "latest 5" feed beside the bid form. */
export function BidFeed({ bids, newIds, currentUserId, status, winningBid }) {
  useNow(15_000);
  const latest = bids.slice(0, 5);
  const lead = leadBidId(bids, status, winningBid);
  if (!latest.length) return null;

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow text-fg-subtle">Latest bids</p>
        {status === 'live' && (
          <Badge tone="live" dot pulse>
            Live feed
          </Badge>
        )}
      </div>
      <ol className="mt-4 space-y-3" aria-live="polite" aria-relevant="additions">
        {latest.map((bid) => (
          <li
            key={bid.id}
            className={cn('flex items-center justify-between gap-3', newIds.has(bid.id) && 'motion-safe:animate-fade-up')}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Avatar name={bid.bidder?.name} src={bid.bidder?.avatarUrl} size="sm" />
              <span className="truncate text-sm">{displayBidder(bid.bidder, currentUserId)}</span>
              {bid.id === lead && <LeadBadge status={status} />}
            </span>
            <span className="shrink-0 text-right">
              <Price value={bid.amount} size="sm" tone={bid.id === lead ? 'accent' : 'default'} />
              <span className="block text-2xs text-fg-subtle">{formatRelative(bid.createdAt)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Full history table (newest first) with "show older bids". */
export function BidHistoryTable({ list, bids, newIds, currentUserId, status, winningBid }) {
  useNow(30_000);
  const lead = leadBidId(bids, status, winningBid);

  if (list.status === 'loading') {
    return (
      <div className="space-y-2" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (list.status === 'error' && !bids.length) {
    return (
      <EmptyState
        as="h3"
        title="We couldn't load the bid history"
        description={list.error?.message}
        action={<Button variant="outline" onClick={list.reload}>Try again</Button>}
      />
    );
  }

  if (!bids.length) {
    return (
      <EmptyState
        as="h3"
        title="No bids yet"
        description={status === 'live' ? 'Be the first to bid on this piece.' : 'Bids will appear here once the auction opens.'}
      />
    );
  }

  return (
    <Card size="sm" bleed flat className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Bid history, newest first</caption>
          <thead className="border-b border-line text-left text-fg-subtle">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Bidder</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Amount</th>
              <th scope="col" className="hidden px-4 py-3 text-right font-medium sm:table-cell">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {bids.map((bid) => {
              const mine = currentUserId && bid.bidder?.id === currentUserId;
              return (
                <tr key={bid.id} className={cn(mine && 'bg-accent-soft', newIds.has(bid.id) && 'motion-safe:animate-fade-in')}>
                  {/* w-full + max-w-0 lets a long name truncate instead of pushing the amount off screen */}
                  <td className="w-full max-w-0 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={bid.bidder?.name} src={bid.bidder?.avatarUrl} size="sm" className="shrink-0" />
                      <span className={cn('min-w-0 truncate', mine && 'font-medium text-accent')}>
                        {displayBidder(bid.bidder, currentUserId)}
                      </span>
                      {bid.id === lead && (
                        <span className="shrink-0">
                          <LeadBadge status={status} />
                        </span>
                      )}
                    </div>
                    <span className={cn('mt-1 block text-xs sm:hidden', mine ? 'text-fg-muted' : 'text-fg-subtle')}>
                      {formatRelative(bid.createdAt)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <Price value={bid.amount} size="sm" tone={bid.id === lead ? 'accent' : 'default'} />
                  </td>
                  <td
                    className={cn(
                      'hidden whitespace-nowrap px-4 py-3 text-right tabular-nums sm:table-cell',
                      mine ? 'text-fg-muted' : 'text-fg-subtle'
                    )}
                    title={formatDateTime(bid.createdAt)}
                  >
                    {formatRelative(bid.createdAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <LoadMore list={list} label="Show older bids" variant="ghost" size="sm" className="flex flex-col items-center gap-2 border-t border-line p-3" />
    </Card>
  );
}
