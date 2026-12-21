import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { useRoom, useSocketEvent } from '@/hooks/useSocket';
import { usersApi } from '@/features/users/api';
import { stateFromSummary } from '@/features/users/bidSummary';
import { CompactCountdown } from '@/features/auctions/Countdown';
import { dueText } from '@/features/payments/paymentView';
import { greeting } from '@/features/studio/insights';
import { AttentionItem, AttentionList, LotRow, StatGrid } from '@/features/dashboard/components';
import { Badge, Button, Card, EmptyState, PageHeader, SectionHeading, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatPrice, formatRelative } from '@/lib/format';

const STATE_BADGE = {
  leading: { tone: 'success', label: 'Leading' },
  outbid: { tone: 'danger', label: 'Outbid' },
};

/**
 * The collector's dashboard home: where they stand, what needs them now (a win to pay for, a
 * lot they've been outbid on that closes within a day), the lots they're in and their latest
 * bids. Lots update live from the lobby, and any change to one of them reloads the page's numbers.
 */
export default function CollectorOverviewPage() {
  const { user } = useAuth();
  const dash = useAsync((signal) => usersApi.dashboard(signal), []);
  const reloadTimer = useRef(0);

  useEffect(() => () => clearTimeout(reloadTimer.current), []);

  useRoom({ join: 'lobby:join', leave: 'lobby:leave' });
  useSocketEvent('lobby:update', (s) => {
    const mine =
      dash.data?.open.some((row) => row.auctionId === s.auctionId) ||
      dash.data?.attention.some((item) => item.auctionId === s.auctionId);
    if (!mine) return;
    if (s.status !== 'ended' && s.status !== 'cancelled') {
      // show the new price and who leads at once…
      dash.setData((data) => ({
        ...data,
        open: data.open.map((row) =>
          row.auctionId === s.auctionId
            ? {
                ...row,
                status: s.status,
                currentPrice: s.currentPrice,
                bidCount: s.bidCount,
                endTime: s.endTime,
                state: stateFromSummary(s, row.viewerBidderId),
              }
            : row
        ),
        attention: data.attention.map((item) =>
          item.kind === 'outbid' && item.auctionId === s.auctionId
            ? { ...item, currentPrice: s.currentPrice, endTime: s.endTime }
            : item
        ),
      }));
    }
    // …then fetch the numbers again (once, after a burst of bids): the tiles, what needs you and
    // your latest bids follow from who leads, and a lot that closes becomes a payment to make
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(dash.reload, 800);
  });

  const data = dash.data;
  const counts = data?.counts;
  const firstName = user.name.split(' ')[0];

  return (
    <div className="space-y-12">
      <PageHeader
        eyebrow="Collector dashboard"
        title={`${greeting()}, ${firstName}`}
        description="Your bids, wins and payments in one place."
        action={
          <Button as={Link} to={paths.auctions} variant="outline">
            Browse live auctions
          </Button>
        }
      />

      <StatGrid
        failed={dash.status === 'error'}
        items={[
          { label: 'Leading', value: counts?.leading, hint: 'Open lots you lead' },
          { label: 'Outbid', value: counts?.outbid, hint: 'Open lots to bid on again' },
          { label: 'Won', value: counts?.won },
          { label: 'Spent', value: counts ? formatPrice(counts.spent) : undefined, hint: 'Paid, less refunds' },
        ]}
      />

      {dash.status === 'error' && !data ? (
        <EmptyState
          as="h2"
          title="We couldn't load your dashboard"
          description={dash.error.message}
          action={
            <Button variant="outline" onClick={dash.reload}>
              Try again
            </Button>
          }
        />
      ) : (
        <>
          <section className="space-y-5" aria-labelledby="attention-title">
            <SectionHeading eyebrow="Now" title={<span id="attention-title">Needs your attention</span>} />
            <AttentionList status={data ? 'success' : 'loading'} clear="Nothing needs you right now. Happy bidding.">
              {data?.attention.map((item) =>
                item.kind === 'payment' ? (
                  <AttentionItem
                    key={`pay-${item.auctionId}`}
                    tone={new Date(item.dueAt).getTime() <= Date.now() ? 'danger' : 'warning'}
                    image={item.image}
                    title={item.title}
                    detail={
                      <>
                        You won this for <span className="tabular-nums text-fg">{formatPrice(item.amount)}</span>.{' '}
                        {dueText(item.dueAt)}.
                      </>
                    }
                    action={
                      <Button as={Link} to={paths.payment(item.auctionId)} size="sm">
                        Pay now
                      </Button>
                    }
                  />
                ) : (
                  <AttentionItem
                    key={`outbid-${item.auctionId}`}
                    tone="danger"
                    image={item.image}
                    title={item.title}
                    detail={
                      <>
                        Outbid at <span className="tabular-nums text-fg">{formatPrice(item.currentPrice)}</span> (yours:{' '}
                        {formatPrice(item.myTopBid)}). Closes in <CompactCountdown target={item.endTime} />.
                      </>
                    }
                    action={
                      <Button as={Link} to={paths.auction(item.auctionId)} size="sm" variant="secondary">
                        Bid again
                      </Button>
                    }
                  />
                )
              )}
            </AttentionList>
          </section>

          <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <section className="space-y-4" aria-labelledby="open-title">
              <SectionHeading
                title={<span id="open-title">You're bidding on</span>}
                action={
                  data?.openTotal > 0 && (
                    <Button as={Link} to={paths.myBids} variant="ghost" size="sm">
                      All bids <span aria-hidden="true">→</span>
                    </Button>
                  )
                }
              />
              {!data ? (
                <Skeleton className="h-48 w-full rounded-xl" />
              ) : data.open.length ? (
                <Card className="px-4 sm:px-5">
                  <ul className="divide-y divide-line">
                    {data.open.map((row) => {
                      const badge = STATE_BADGE[row.state];
                      return (
                        <LotRow
                          key={row.auctionId}
                          to={row.hidden ? undefined : paths.auction(row.auctionId)}
                          image={row.image}
                          title={row.title}
                          meta={
                            row.status === 'scheduled' ? (
                              <>Opens {formatRelative(row.startTime)}</>
                            ) : (
                              <>
                                {formatPrice(row.currentPrice)} · ends in <CompactCountdown target={row.endTime} />
                              </>
                            )
                          }
                          aside={
                            row.status === 'scheduled' ? (
                              <Badge tone="info">Upcoming</Badge>
                            ) : (
                              badge && <Badge tone={badge.tone}>{badge.label}</Badge>
                            )
                          }
                        />
                      );
                    })}
                  </ul>
                </Card>
              ) : (
                <EmptyState
                  as="h3"
                  title="You're not in any open auction"
                  description="Find a piece you love and place your first bid."
                  action={
                    <Button as={Link} to={paths.auctions}>
                      Browse auctions
                    </Button>
                  }
                />
              )}
            </section>

            <section className="space-y-4" aria-labelledby="recent-title">
              <SectionHeading title={<span id="recent-title">Your latest bids</span>} />
              {!data ? (
                <Skeleton className="h-48 w-full rounded-xl" />
              ) : data.recentBids.length ? (
                <Card className="p-2">
                  <ol className="divide-y divide-line">
                    {data.recentBids.map((bid) => (
                      <li key={bid.id} className="flex items-baseline justify-between gap-3 px-3 py-3">
                        {bid.hidden ? (
                          <span className="min-w-0 truncate text-sm text-fg-muted">{bid.title}</span>
                        ) : (
                          <Link to={paths.auction(bid.auctionId)} className="min-w-0 truncate text-sm text-fg hover:text-accent">
                            {bid.title}
                          </Link>
                        )}
                        <span className="shrink-0 text-right">
                          <span className="block text-sm tabular-nums text-fg">{formatPrice(bid.amount)}</span>
                          <span className="block text-xs text-fg-subtle">{formatRelative(bid.at)}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </Card>
              ) : (
                <p className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-fg-muted">
                  Your bids will show here.
                </p>
              )}
              {counts && (
                <p className="text-sm text-fg-subtle">
                  {counts.joined} {counts.joined === 1 ? 'auction' : 'auctions'} joined so far.{' '}
                  <Link to={paths.purchases} className="text-accent underline-offset-2 hover:underline">
                    See your purchases
                  </Link>
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
