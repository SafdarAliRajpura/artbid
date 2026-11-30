import { Link, useSearchParams } from 'react-router';
import { usePagedList } from '@/hooks/usePagedList';
import { useRoom, useSocketEvent } from '@/hooks/useSocket';
import { usersApi } from '@/features/users/api';
import { CompactCountdown } from '@/features/auctions/Countdown';
import { Badge, Button, EmptyState, LoadMore, Price, SectionHeading, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatDateTime, formatPrice } from '@/lib/format';
import { useAsync } from '@/hooks/useAsync';
import { artLinkProps } from '@/lib/viewTransition';
import { cn } from '@/lib/cn';
import { dueText, paymentLabel } from '@/features/payments/paymentView';
import { responsiveImage } from '@/lib/images';

const FILTERS = [
  {
    id: 'active',
    label: 'Active',
    empty: ['No active bids', 'Find a live auction and place your first bid.'],
  },
  {
    id: 'won',
    label: 'Won',
    empty: ['No wins yet', "When you win an auction, it'll be listed here."],
  },
  {
    id: 'lost',
    label: 'Lost',
    empty: ['Nothing here', 'Auctions you bid on but did not win appear here.'],
  },
  {
    id: 'all',
    label: 'All',
    empty: ["You haven't bid yet", 'Your bidding history will appear here.'],
  },
];

const STATE_BADGES = {
  leading: { tone: 'success', label: 'Leading' },
  outbid: { tone: 'danger', label: 'Outbid' },
  won: { tone: 'accent', label: 'Won' },
  lost: { tone: 'neutral', label: 'Lost' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
};

/** myBidderId is this collector's per-auction bidder id (live updates never carry real user ids). */
function stateFromSummary(summary, myBidderId) {
  if (summary.status === 'ended') return summary.highestBidderId === myBidderId ? 'won' : 'lost';
  if (summary.status === 'cancelled') return 'cancelled';
  return summary.highestBidderId === myBidderId ? 'leading' : 'outbid';
}

const STRIPES = {
  leading: 'bg-success',
  outbid: 'bg-live',
  won: 'bg-accent',
  lost: 'bg-line-strong',
  cancelled: 'bg-line-strong',
};

/** One sentence that says where you stand, in plain language. */
function standing(state, row) {
  const { auction, myTopBid } = row;
  if (state === 'outbid')
    return {
      tone: 'text-live',
      text: `You've been outbid by ${formatPrice(auction.currentPrice - myTopBid)}`,
    };
  if (state === 'leading') return { tone: 'text-success', text: "You're the highest bidder" };
  if (state === 'won')
    return {
      tone: 'text-accent',
      text:
        row.payment?.status === 'awaiting'
          ? `Won for ${formatPrice(auction.currentPrice)} · ${dueText(row.payment.dueAt) || 'Payment due'}`
          : `Won for ${formatPrice(auction.currentPrice)}`,
    };
  if (state === 'cancelled')
    return {
      tone: 'text-fg-subtle',
      text: 'The artist cancelled this auction',
    };
  return {
    tone: 'text-fg-subtle',
    text: `Sold to another collector for ${formatPrice(auction.currentPrice)}`,
  };
}

function BidRow({ row }) {
  const { auction, state, myTopBid, myBidCount } = row;
  const badge = STATE_BADGES[state];
  const cover = auction.artwork?.coverImage ?? auction.artwork?.images?.[0];
  const isOpen = auction.status === 'live' || auction.status === 'scheduled';
  const line = standing(state, row);

  return (
    <li className="relative overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-line-strong">
      <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1', STRIPES[state])} />
      <div className="flex flex-col gap-4 p-4 pl-6 sm:p-5 sm:pl-7 lg:flex-row lg:items-center">
        <Link to={paths.auction(auction.id)} {...artLinkProps(cover)} className="group flex min-w-0 flex-1 items-center gap-5">
          {cover && (
            <span
              className="shrink-0 rounded-[2px] p-1 shadow-card"
              style={{
                background: 'linear-gradient(135deg, #e9cf8f, #c9a24d 40%, #85672c)',
              }}
            >
              <img {...responsiveImage(cover, { width: 88 })} alt="" className="block size-20 bg-paper-100 object-cover p-1" />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={badge.tone}>{badge.label}</Badge>
              {row.payment && <Badge tone={paymentLabel(row.payment.status).tone}>{paymentLabel(row.payment.status).label}</Badge>}
              {auction.status === 'live' && (
                <span className="text-xs text-fg-muted">
                  Ends in <CompactCountdown target={auction.endTime} className="font-medium text-fg" />
                </span>
              )}
              {auction.status === 'scheduled' && <span className="text-xs text-fg-muted">Not open yet</span>}
              {!isOpen && <span className="text-xs text-fg-subtle">{formatDateTime(auction.endTime)}</span>}
            </div>
            <p className="mt-1.5 truncate font-display text-2xl transition-colors group-hover:text-accent">
              {auction.artwork?.title}
            </p>
            <p className={cn('text-sm', line.tone)}>{line.text}</p>
          </div>
        </Link>

        <div className="flex items-center justify-between gap-6 border-t border-line pt-4 lg:border-0 lg:pt-0">
          <dl className="flex gap-6 text-right">
            <div>
              <dt className="text-xs text-fg-subtle">Your top bid</dt>
              <dd>
                <Price value={myTopBid} size="md" />
              </dd>
              <dd className="text-[0.6875rem] text-fg-subtle">
                {myBidCount} {myBidCount === 1 ? 'bid' : 'bids'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">{isOpen ? 'Current' : 'Final'}</dt>
              <dd>
                <Price
                  value={auction.currentPrice}
                  size="md"
                  tone={state === 'outbid' ? 'accent' : 'default'}
                  flashKey={row._flash}
                />
              </dd>
            </div>
          </dl>
          {row.payment ? (
            <Button
              as={Link}
              to={paths.payment(auction.id)}
              size="sm"
              variant={row.payment.status === 'awaiting' ? 'primary' : 'secondary'}
            >
              {row.payment.status === 'awaiting' ? 'Pay now' : 'Receipt'}
            </Button>
          ) : (
            <Button as={Link} to={paths.auction(auction.id)} size="sm" variant={state === 'outbid' ? 'primary' : 'secondary'}>
              {state === 'outbid' ? 'Bid again' : 'View'}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

/** Where you stand across every auction you've joined (from the "all" list). */
function Summary({ rows }) {
  const count = (state) => rows.filter((r) => r.state === state).length;
  const leading = rows.filter((r) => r.state === 'leading');
  const committed = leading.reduce((sum, r) => sum + r.myTopBid, 0);
  const outbid = count('outbid');
  return (
    <div
      data-theme="night"
      className="relative isolate overflow-hidden rounded-3xl border border-line bg-canvas p-6 text-fg sm:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_90%_at_100%_0%,rgb(201_162_77/0.14),transparent_70%)]"
      />
      <dl data-reveal-stagger className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        {[
          ['Leading', leading.length, 'text-success'],
          ['Outbid', outbid, outbid ? 'text-live' : 'text-fg'],
          ['Won', count('won'), 'text-accent'],
          ['Committed', formatPrice(committed), 'text-fg'],
        ].map(([label, value, tone]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="eyebrow mt-2 text-fg-subtle">{label}</dt>
            <dd className={cn('font-display text-4xl leading-none tabular-nums lining-nums sm:text-5xl', tone)}>{value}</dd>
          </div>
        ))}
      </dl>
      {outbid > 0 && (
        <p className="mt-6 flex items-center gap-2 border-t border-line pt-5 text-sm text-fg-muted">
          <span className="size-1.5 rounded-full bg-live motion-safe:animate-live-pulse" aria-hidden="true" />
          {outbid === 1 ? 'One auction needs' : `${outbid} auctions need`} your attention: someone has outbid you.
        </p>
      )}
    </div>
  );
}

export default function MyBidsPage() {
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.id === params.get('filter')) ?? FILTERS[0];

  const list = usePagedList((page, signal) => usersApi.myBids({ filter: filter.id, page, limit: 12 }, signal), [filter.id]);

  // Every auction joined, for the summary (one small request; the list above is per filter)
  const overview = useAsync((signal) => usersApi.myBids({ filter: 'all', limit: 48 }, signal), []);

  useRoom({ join: 'lobby:join', leave: 'lobby:leave' });
  useSocketEvent('lobby:update', (s) =>
    list.updateItem(s.auctionId, (row) => ({
      ...row,
      state: stateFromSummary(s, row.auction.viewerBidderId),
      auction: {
        ...row.auction,
        status: s.status,
        currentPrice: s.currentPrice,
        bidCount: s.bidCount,
        endTime: s.endTime,
      },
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

      {overview.status === 'success' && overview.data.items.length > 0 && <Summary rows={overview.data.items} />}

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
          action={
            <Button variant="outline" onClick={list.reload}>
              Try again
            </Button>
          }
        />
      ) : !list.items.length ? (
        <EmptyState
          title={filter.empty[0]}
          description={filter.empty[1]}
          action={
            <Button as={Link} to={paths.auctions}>
              Explore auctions
            </Button>
          }
        />
      ) : (
        <>
          <ul data-reveal-stagger className="space-y-3">
            {list.items.map((row) => (
              <BidRow key={row.id} row={row} />
            ))}
          </ul>
          <LoadMore list={list} />
        </>
      )}
    </div>
  );
}
