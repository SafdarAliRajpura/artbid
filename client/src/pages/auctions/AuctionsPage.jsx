import { useSearchParams } from 'react-router';
import { Button, EmptyState, LoadMore, SectionHeading, Skeleton } from '@/components/ui';
import { usePagedList } from '@/hooks/usePagedList';
import { useRoom, useSocketEvent } from '@/hooks/useSocket';
import { auctionsApi } from '@/features/auctions/api';
import { AuctionCard } from '@/features/auctions/AuctionCard';
import { cn } from '@/lib/cn';

const TABS = [
  { id: 'live', label: 'Live now', sort: 'ending_soon', empty: ['No live auctions right now', 'Check the Upcoming tab. New auctions open regularly.'] },
  { id: 'scheduled', label: 'Upcoming', sort: 'starting_soon', empty: ['Nothing scheduled yet', 'Artists schedule new auctions all the time. Check back soon.'] },
  { id: 'ended', label: 'Ended', sort: 'recently_ended', empty: ['No finished auctions yet', 'Results will appear here once auctions close.'] },
];

export default function AuctionsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('status')) ?? TABS[0];

  const list = usePagedList(
    (page, signal) => auctionsApi.list({ status: tab.id, sort: tab.sort, page, limit: 12 }, signal),
    [tab.id],
    { cacheKey: 'auctions' }
  );

  // Live price / status updates for every card on the page
  useRoom({ join: 'lobby:join', leave: 'lobby:leave' });
  useSocketEvent('lobby:update', (s) =>
    list.updateItem(s.auctionId, (a) => ({
      ...a,
      status: s.status,
      currentPrice: s.currentPrice,
      nextMinBid: s.nextMinBid,
      bidCount: s.bidCount,
      startTime: s.startTime,
      endTime: s.endTime,
      _flash: s.bidCount !== a.bidCount ? (a._flash ?? 0) + 1 : a._flash,
    }))
  );

  // A live auction that closes (or an upcoming one that opens) while the page is open moves
  // out of its tab instead of lingering there with the wrong status.
  const visible = list.items.filter((auction) => auction.status === tab.id);

  return (
    <div className="space-y-10">
      <SectionHeading
        as="h1"
        eyebrow="Auctions"
        title="Bid on original work, live"
        description="Timed auctions with transparent bidding. Prices update in real time."
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Auction status">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === tab.id}
            onClick={() => setParams({ status: t.id }, { replace: true })}
            className={cn(
              'rounded-full border px-5 py-2 text-sm transition-colors duration-200',
              t.id === tab.id
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line-strong text-fg-muted hover:border-fg-subtle hover:text-fg'
            )}
          >
            {t.label}
            {t.id === tab.id && list.meta && <span className="ml-2 tabular-nums text-fg-subtle">{list.meta.total}</span>}
          </button>
        ))}
      </div>

      {list.status === 'loading' ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="aspect-[4/6] w-full rounded-xl" />
          ))}
        </div>
      ) : list.status === 'error' && !list.items.length ? (
        <EmptyState
          title="We couldn't load auctions"
          description={list.error?.message}
          action={<Button variant="outline" onClick={list.reload}>Try again</Button>}
        />
      ) : !visible.length ? (
        <EmptyState title={tab.empty[0]} description={tab.empty[1]} />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((auction) => (
              <AuctionCard key={auction.id} auction={auction} />
            ))}
          </div>
          <LoadMore list={list} />
        </>
      )}
    </div>
  );
}
