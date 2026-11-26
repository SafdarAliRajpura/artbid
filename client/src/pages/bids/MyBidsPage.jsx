import { Link, useSearchParams } from 'react-router';
import { usePagedList } from '@/hooks/usePagedList';
import { useRoom, useSocketEvent } from '@/hooks/useSocket';
import { usersApi } from '@/features/users/api';
import { CompactCountdown } from '@/features/auctions/Countdown';
import { Badge, Button, EmptyState, Price, SectionHeading, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const FILTERS = [
  { id: 'active', label: 'Active', empty: ['No active bids', 'Find a live auction and place your first bid.'] },
  { id: 'won', label: 'Won', empty: ['No wins yet', "When you win an auction, it'll be listed here."] },
  { id: 'lost', label: 'Lost', empty: ['Nothing here', 'Auctions you bid on but did not win appear here.'] },
  { id: 'all', label: 'All', empty: ["You haven't bid yet", 'Your bidding history will appear here.'] },
];

const STATE_BADGES = {
  leading: { tone: 'success', label: 'Leading' },
  outbid: { tone: 'danger', label: 'Outbid' },
  won: { tone: 'accent', label: 'Won' },
  lost: { tone: 'neutral', label: 'Lost' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
};

/** myBidderId is this collector's pseudonym in that auction (live updates never carry real ids). */
function stateFromSummary(summary, myBidderId) {
  if (summary.status === 'ended') return summary.highestBidderId === myBidderId ? 'won' : 'lost';
  if (summary.status === 'cancelled') return 'cancelled';
  return summary.highestBidderId === myBidderId ? 'leading' : 'outbid';
}

function BidRow({ row }) {
  const { auction, state, myTopBid, myBidCount } = row;
  const badge = STATE_BADGES[state];
  const cover = auction.artwork?.coverImage ?? auction.artwork?.images?.[0];
  const isOpen = auction.status === 'live' || auction.status === 'scheduled';

  return (
    <li className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center">
      <Link to={paths.auction(auction.id)} className="group flex min-w-0 flex-1 items-center gap-4">
        {cover && <img src={cover.url} alt="" className="size-16 shrink-0 rounded-frame object-cover" />}
        <div className="min-w-0">
          <p className="truncate font-display text-xl transition-colors group-hover:text-accent">{auction.artwork?.title}</p>
          <p className="text-xs text-fg-subtle">
            by {auction.profile?.displayName} · {myBidCount} {myBidCount === 1 ? 'bid' : 'bids'} from you
          </p>
        </div>
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:justify-end">
        <Badge tone={badge.tone}>{badge.label}</Badge>
        <div className="text-right">
          <p className="text-xs text-fg-subtle">Your top bid</p>
          <Price value={myTopBid} size="sm" />
        </div>
        <div className="text-right">
          <p className="text-xs text-fg-subtle">{isOpen ? 'Current' : 'Final'}</p>
          <Price value={auction.currentPrice} size="sm" tone={state === 'outbid' ? 'accent' : 'default'} flashKey={row._flash} />
        </div>
        <div className="w-28 text-right text-xs text-fg-muted">
          {auction.status === 'live' ? (
            <>
              Ends in <CompactCountdown target={auction.endTime} />
            </>
          ) : auction.status === 'scheduled' ? (
            'Not open yet'
          ) : (
            formatDateTime(auction.endTime)
          )}
        </div>
        <Button as={Link} to={paths.auction(auction.id)} size="sm" variant={state === 'outbid' ? 'primary' : 'secondary'}>
          {state === 'outbid' ? 'Bid again' : 'View'}
        </Button>
      </div>
    </li>
  );
}

export default function MyBidsPage() {
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.id === params.get('filter')) ?? FILTERS[0];

  const list = usePagedList(
    (page, signal) => usersApi.myBids({ filter: filter.id, page, limit: 12 }, signal),
    [filter.id]
  );

  useRoom({ join: 'lobby:join', leave: 'lobby:leave' });
  useSocketEvent('lobby:update', (s) =>
    list.updateItem(s.auctionId, (row) => ({
      ...row,
      state: stateFromSummary(s, row.auction.viewerBidderId),
      auction: { ...row.auction, status: s.status, currentPrice: s.currentPrice, bidCount: s.bidCount, endTime: s.endTime },
      _flash: s.bidCount !== row.auction.bidCount ? (row._flash ?? 0) + 1 : row._flash,
    }))
  );

  return (
    <div className="space-y-10">
      <SectionHeading
        as="h1"
        eyebrow="Collector"
        title="My bids"
        description="Every auction you've joined, updated live."
        action={
          <Button as={Link} to={paths.auctions} variant="ghost">
            Browse live auctions →
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter bids">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={f.id === filter.id}
            onClick={() => setParams({ filter: f.id }, { replace: true })}
            className={cn(
              'rounded-full border px-5 py-2 text-sm transition-colors duration-200',
              f.id === filter.id
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line-strong text-fg-muted hover:border-fg-subtle hover:text-fg'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {list.status === 'loading' ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : list.status === 'error' && !list.items.length ? (
        <EmptyState
          title="We couldn't load your bids"
          description={list.error?.message}
          action={<Button variant="outline" onClick={list.reload}>Try again</Button>}
        />
      ) : !list.items.length ? (
        <EmptyState
          title={filter.empty[0]}
          description={filter.empty[1]}
          action={<Button as={Link} to={paths.auctions}>Explore auctions</Button>}
        />
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {list.items.map((row) => (
              <BidRow key={row.id} row={row} />
            ))}
          </ul>
          {list.hasMore && (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={list.loadMore} loading={list.status === 'loading-more'}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
