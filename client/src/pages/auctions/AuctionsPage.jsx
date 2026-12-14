import { DoorLink } from '@/features/transitions/DoorLink';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, EmptyState, LoadMore, Skeleton } from '@/components/ui';
import { usePagedList } from '@/hooks/usePagedList';
import { useAsync } from '@/hooks/useAsync';
import { useNow } from '@/hooks/useNow';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useRoom, useSocketEvent } from '@/hooks/useSocket';
import { auctionsApi } from '@/features/auctions/api';
import { AuctionCard } from '@/features/auctions/AuctionCard';
import { Countdown, CompactCountdown } from '@/features/auctions/Countdown';
import { AuctionFuse } from '@/features/auctions/AuctionFuse';
import { RollingPrice } from '@/features/auctions/RollingPrice';
import { groupByOpeningDay, isClosingSoon, pushBid } from '@/features/auctions/floor';
import { TAB_SORTS, auctionCountQuery, auctionListQuery } from '@/features/auctions/queries';
import { ProgressiveImage } from '@/components/layout/ProgressiveImage';
import { formatPrice } from '@/lib/format';
import { artLinkProps } from '@/lib/viewTransition';
import { cn } from '@/lib/cn';
import { paths } from '@/routes/paths';

const TABS = [
  { id: 'live', label: 'Live now', sort: TAB_SORTS.live, empty: ['No live auctions right now', 'Check the Upcoming tab. New auctions open regularly.'] },
  { id: 'scheduled', label: 'Upcoming', sort: TAB_SORTS.scheduled, empty: ['Nothing scheduled yet', 'Artists schedule new auctions all the time. Check back soon.'] },
  { id: 'ended', label: 'Results', sort: TAB_SORTS.ended, empty: ['No finished auctions yet', 'Results will appear here once auctions close.'] },
];

/** Live / upcoming / ended totals for the stats strip and tab badges. */
function loadCounts(signal) {
  return Promise.all(
    TABS.map((t) =>
      auctionsApi
        .list(auctionCountQuery(t), signal)
        .then((res) => [t.id, { total: res.meta?.total ?? 0, first: res.items[0] ?? null }])
        .catch(() => [t.id, { total: 0, first: null }])
    )
  ).then(Object.fromEntries);
}

function StatsStrip({ counts }) {
  const nextClose = counts?.live?.first;
  return (
    <dl className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl border border-line bg-surface px-5 py-4 text-sm">
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-live motion-safe:animate-live-pulse" aria-hidden="true" />
        <dt className="sr-only">Live now</dt>
        <dd>
          <span className="font-semibold tabular-nums text-fg">{counts?.live?.total ?? '—'}</span> <span className="text-fg-muted">live now</span>
        </dd>
      </div>
      <div>
        <dt className="sr-only">Opening soon</dt>
        <dd>
          <span className="font-semibold tabular-nums text-fg">{counts?.scheduled?.total ?? '—'}</span>{' '}
          <span className="text-fg-muted">opening soon</span>
        </dd>
      </div>
      <div>
        <dt className="sr-only">Results</dt>
        <dd>
          <span className="font-semibold tabular-nums text-fg">{counts?.ended?.total ?? '—'}</span> <span className="text-fg-muted">sold or closed</span>
        </dd>
      </div>
      {nextClose && (
        <div className="sm:ml-auto">
          <dt className="sr-only">Next to close</dt>
          <dd className="text-fg-muted">
            Next hammer in{' '}
            <CompactCountdown target={nextClose.endTime} overText="moments" className="font-semibold text-fg" />
          </dd>
        </div>
      )}
    </dl>
  );
}

/** Bids landing anywhere on the site, as they happen. */
function BidStream({ bids }) {
  if (!bids.length) return null;
  return (
    <section aria-label="Live bids across ArtBid" className="flex items-center gap-3 overflow-hidden">
      <p className="eyebrow shrink-0 text-live">Live bids</p>
      <ul className="flex min-w-0 gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {bids.map((bid) => (
          <li key={bid.id} className="shrink-0 motion-safe:animate-fade-up">
            <Link
              to={paths.auction(bid.auctionId)}
              className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-fg-muted transition-colors hover:border-line-strong hover:text-fg"
            >
              <span className="font-medium text-fg">{bid.bidder}</span> bid
              <span className="font-semibold tabular-nums text-accent">{formatPrice(bid.amount)}</span>
              {bid.title && <span className="max-w-[10rem] truncate">on {bid.title}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The live lot closing next, given the stage. */
function FeaturedLot({ auction }) {
  const art = auction.artwork ?? {};
  const cover = art.coverImage ?? art.images?.[0];
  return (
    <article
      data-theme="night"
      className="relative isolate grid overflow-hidden rounded-3xl border border-live/30 bg-canvas text-fg lg:grid-cols-[1fr_1.05fr]"
    >
      <Link
        to={paths.auction(auction.id)}
        {...artLinkProps(cover)}
        data-cursor="Bid"
        className="group relative block aspect-[4/3] overflow-hidden bg-surface-sunken lg:aspect-auto lg:min-h-[26rem]"
      >
        {cover && (
          <ProgressiveImage
            image={cover}
            sizes="(min-width: 1024px) 48vw, 100vw"
            alt={art.title ?? ''}
            className="absolute inset-0 size-full object-cover transition-[transform,opacity] duration-[1200ms] ease-gallery group-hover:scale-[1.03]"
          />
        )}
        <span className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-canvas/85 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-live">
          <span className="size-1.5 rounded-full bg-live motion-safe:animate-live-pulse" aria-hidden="true" />
          Closing next
        </span>
      </Link>
      <div className="flex flex-col justify-center gap-6 p-6 sm:p-10">
        <div>
          <p className="eyebrow text-fg-subtle">by {auction.profile?.displayName}</p>
          <h2 className="mt-2 text-display-md">{art.title}</h2>
        </div>
        <div>
          <p className="eyebrow mb-3 text-fg-subtle">Hammer falls in</p>
          <Countdown target={auction.endTime} label="Ends in" />
          <AuctionFuse start={auction.startTime} end={auction.endTime} />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5">
          <div>
            <p className="eyebrow text-fg-subtle">{auction.bidCount ? 'Current bid' : 'Starting at'}</p>
            <RollingPrice
              value={auction.bidCount ? auction.currentPrice : auction.startingPrice}
              flashKey={auction._flash}
              className="text-4xl text-accent"
            />
            <p className="mt-1 text-xs text-fg-subtle">
              {auction.bidCount} {auction.bidCount === 1 ? 'bid' : 'bids'}
            </p>
          </div>
          <Button as={DoorLink} to={paths.auction(auction.id)} size="lg">
            Enter the room <span aria-hidden="true">→</span>
          </Button>
        </div>
      </div>
    </article>
  );
}

function LotGrid({ auctions, now }) {
  return (
    <div data-reveal-stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {auctions.map((auction) => {
        const soon = isClosingSoon(auction, now);
        return (
          <div key={auction.id} className={cn('relative rounded-xl', soon && 'ring-2 ring-live/50 ring-offset-2 ring-offset-canvas')}>
            {soon && (
              <span className="absolute -top-3 right-4 z-10 rounded-full bg-live px-2.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-white shadow-live">
                Closing soon
              </span>
            )}
            <AuctionCard auction={auction} />
          </div>
        );
      })}
    </div>
  );
}

export default function AuctionsPage() {
  usePageMeta({ title: 'Auctions', description: 'Live and upcoming auctions of original art.' });
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('status')) ?? TABS[0];
  const now = useNow(30_000);
  const counts = useAsync(loadCounts, []);
  const [bids, setBids] = useState([]);

  const list = usePagedList(
    (page, signal) => auctionsApi.list(auctionListQuery(tab, page), signal),
    [tab.id],
    { cacheKey: 'auctions' }
  );

  // Live price / status updates for every lot, plus the site-wide bid stream
  useRoom({ join: 'lobby:join', leave: 'lobby:leave' });
  useSocketEvent('lobby:update', (s) => {
    list.updateItem(s.auctionId, (a) => ({
      ...a,
      status: s.status,
      currentPrice: s.currentPrice,
      nextMinBid: s.nextMinBid,
      bidCount: s.bidCount,
      startTime: s.startTime,
      endTime: s.endTime,
      _flash: s.bidCount !== a.bidCount ? (a._flash ?? 0) + 1 : a._flash,
    }));
    if (s.bid) {
      const title = list.items.find((a) => a.id === s.auctionId)?.artwork?.title;
      setBids((stream) =>
        pushBid(stream, { id: s.bid.id, auctionId: s.auctionId, amount: s.bid.amount, bidder: s.bid.bidder?.name ?? 'A collector', title })
      );
    }
  });

  // A live auction that closes (or an upcoming one that opens) moves out of its tab
  const visible = list.items.filter((auction) => auction.status === tab.id);
  const [featured, ...rest] = visible;

  let content;
  if (list.status === 'loading') {
    content = (
      <div className="space-y-6" aria-hidden="true">
        {tab.id === 'live' && <Skeleton className="h-[26rem] w-full rounded-3xl" />}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-[4/6] w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  } else if (list.status === 'error' && !list.items.length) {
    content = (
      <EmptyState
        title="We couldn't load auctions"
        description={list.error?.message}
        action={<Button variant="outline" onClick={list.reload}>Try again</Button>}
      />
    );
  } else if (!visible.length) {
    content = <EmptyState title={tab.empty[0]} description={tab.empty[1]} />;
  } else if (tab.id === 'live') {
    content = (
      <div className="space-y-10">
        <FeaturedLot auction={featured} />
        {rest.length > 0 && <LotGrid auctions={rest} now={now} />}
      </div>
    );
  } else if (tab.id === 'scheduled') {
    content = (
      <div className="space-y-12">
        {groupByOpeningDay(visible, now).map((group) => (
          <section key={group.label} aria-label={`Opening ${group.label}`} className="space-y-5">
            <h2 className="flex items-center gap-4 font-display text-3xl">
              {group.label}
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
              <span className="font-sans text-sm text-fg-subtle">
                {group.items.length} {group.items.length === 1 ? 'lot' : 'lots'}
              </span>
            </h2>
            <LotGrid auctions={group.items} now={now} />
          </section>
        ))}
      </div>
    );
  } else {
    content = <LotGrid auctions={visible} now={now} />;
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow text-accent">The auction floor</p>
          <h1 className="mt-3 text-display-lg">Bid on original work, live</h1>
          <p className="mt-3 max-w-xl text-fg-muted">Timed auctions with transparent bidding. Every price on this page updates the moment a bid lands.</p>
        </div>
        <div
          role="group"
          aria-label="Auction status"
          className="flex shrink-0 gap-1 self-start rounded-full border border-line bg-surface-sunken p-1 lg:self-auto"
        >
          {TABS.map((t) => {
            const total = counts.data?.[t.id]?.total;
            const active = t.id === tab.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => setParams({ status: t.id }, { replace: true })}
                className={cn(
                  'flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors duration-200',
                  active ? 'bg-surface-raised text-fg shadow-card ring-1 ring-line-strong' : 'text-fg-muted hover:text-fg'
                )}
              >
                {t.id === 'live' && <span className="size-1.5 rounded-full bg-live" aria-hidden="true" />}
                {t.label}
                {typeof total === 'number' && <span className="tabular-nums text-fg-subtle">{total}</span>}
              </button>
            );
          })}
        </div>
      </header>

      <StatsStrip counts={counts.data} />
      <BidStream bids={bids} />

      {content}
      {list.status !== 'loading' && visible.length > 0 && <LoadMore list={list} />}
    </div>
  );
}
