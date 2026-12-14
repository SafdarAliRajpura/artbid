import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useSocketEvent } from '@/hooks/useSocket';
import { Alert, Button, Skeleton } from '@/components/ui';
import { syncServerClock } from '@/lib/clock';
import { formatDateTime, formatPrice } from '@/lib/format';
import { adminApi } from '@/features/admin/api';
import { FLOOR_FILTERS, applyAuctionUpdate } from '@/features/admin/adminMath';
import { CountUp, Panel, Thumb } from '@/features/admin/components';
import { ActivityTimeline, LiveIndicator } from '@/features/admin/ActivityTimeline';
import { LiveFloor } from '@/features/admin/LiveFloor';
import { useActivityFeed } from '@/features/admin/useActivityFeed';
import { useAsync } from '@/hooks/useAsync';
import { Tabs } from '@/features/admin/components';
import { Constellation } from '@/features/admin/Constellation';
import { useQueryFilter } from '@/features/admin/listing';

const LEAVE_AFTER_MS = 6000; // an ended lot stays on the floor long enough to see its SOLD tag

/** /admin/live — every live auction at once, in 3D, with bids pulsing in as they happen. */
export default function AdminLivePage() {
  usePageMeta({ title: 'Live floor' });
  const [state, setState] = useState({ status: 'loading', live: [], next: [], error: null });
  const [events, setEvents] = useState([]);

  // Only the newest load may land: a slower, older one is aborted so it can't overwrite it
  const loadRef = useRef(null);
  const load = useCallback(() => {
    loadRef.current?.abort();
    const controller = new AbortController();
    loadRef.current = controller;
    const started = Date.now();
    adminApi
      .live(controller.signal)
      .then((data) => {
        syncServerClock(data.serverTime, started);
        setState({ status: 'success', live: data.live, next: data.next, error: null });
      })
      .catch((error) => error?.name !== 'CanceledError' && setState((s) => ({ ...s, status: 'error', error })));
    return () => controller.abort();
  }, []);
  useEffect(() => load(), [load]);

  const [view, setView] = useQueryFilter('view', 'floor');
  const [range, setRange] = useState(7);
  const stars = useAsync(
    (signal) => (view === 'constellation' ? adminApi.constellation(range, signal) : Promise.resolve(null)),
    [view, range]
  );
  const starsRef = useRef(null);
  const reloadStars = useRef(null);
  const onUnknown = useCallback(() => {
    // a bid from someone (or on a lot) not on the map yet: redraw it shortly
    clearTimeout(reloadStars.current);
    reloadStars.current = setTimeout(() => stars.reload(), 1500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => clearTimeout(reloadStars.current), []);
  const feed = useActivityFeed({
    onItem: (item) => {
      if (item.type === 'bid' && item.bidderId) starsRef.current?.shoot(item.bidderId, item.auctionId);
    },
  });
  const consumed = useCallback(() => setEvents([]), []);

  // price, bids and clock changes for the lots on the floor
  useSocketEvent('admin:auction', (update) => {
    const lot = state.live.find((l) => l.auctionId === update.auctionId);
    if (!lot) {
      if (update.status === 'live') load(); // a new auction went live: fetch it with its artwork
      return;
    }
    setState((s) => ({ ...s, live: applyAuctionUpdate(s.live, update) }));
    const ended = update.status === 'ended' || update.status === 'cancelled';
    // a pulse for a new bid only (an extension of the clock reports the same bid count)
    if (ended || update.bidCount > lot.bidCount) {
      setEvents((queue) => [
        ...queue,
        ended
          ? { kind: 'end', auctionId: update.auctionId, status: update.status, bidCount: update.bidCount }
          : { kind: 'bid', auctionId: update.auctionId, currentPrice: update.currentPrice, bidCount: update.bidCount },
      ]);
    }
    if (ended) {
      setTimeout(
        () => setState((s) => ({ ...s, live: s.live.filter((lot) => lot.auctionId !== update.auctionId) })),
        LEAVE_AFTER_MS
      );
    }
  });

  const totalBids = state.live.reduce((sum, lot) => sum + lot.bidCount, 0);
  const totalValue = state.live.reduce((sum, lot) => sum + lot.currentPrice, 0);
  const watching = state.live.reduce((sum, lot) => sum + (lot.viewers ?? 0), 0);
  const bidsOnly = feed.items.filter((item) =>
    ['bid', 'auction_started', 'auction_ended', 'auction_cancelled'].includes(item.type)
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-accent">Right now</p>
          <h1 className="mt-2 text-display-md">The live floor</h1>
          <p className="mt-2 max-w-xl text-fg-muted">
            Every live auction on its own plinth. A ring of light runs up when someone bids, and the lots closest to their finish
            glow warmest.
          </p>
        </div>
        {/* four figures: a 2 × 2 grid on phones, one row from sm up */}
        <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:w-auto sm:gap-6 sm:text-right">
          {[
            ['Live', state.live.length, (n) => Math.round(n)],
            ['Bids', totalBids, (n) => Math.round(n).toLocaleString('en-IN')],
            ['On the floor', totalValue, formatPrice],
            ['Watching', watching, (n) => Math.round(n)],
          ].map(([label, value, format]) => (
            <div key={label}>
              <dt className="text-xs text-fg-subtle">{label}</dt>
              <dd className="font-display text-2xl text-fg">
                <CountUp value={value} format={format} />
              </dd>
            </div>
          ))}
        </dl>
      </header>

      {state.status === 'error' && (
        <Alert>
          Couldn't load the live floor.{' '}
          <Button variant="ghost" size="sm" onClick={load}>
            Try again
          </Button>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: 'floor', label: 'Floor' },
            { value: 'constellation', label: 'Constellation' },
          ]}
        />
        {view === 'constellation' && (
          <Tabs
            label="Bids from"
            value={range}
            onChange={setRange}
            options={[
              { value: 1, label: '24 hours' },
              { value: 7, label: '7 days' },
              { value: 30, label: '30 days' },
            ]}
          />
        )}
      </div>

      <div className="grid gap-6 *:min-w-0 xl:grid-cols-[1fr_22rem]">
        <Panel className={view === 'constellation' ? '' : 'p-2 sm:p-2'}>
          {view === 'constellation' ? (
            stars.data ? (
              <Constellation ref={starsRef} data={stars.data} onUnknown={onUnknown} />
            ) : stars.status === 'error' ? (
              <Alert>Couldn't load the constellation.</Alert>
            ) : (
              <Skeleton className="h-[460px] rounded-xl sm:h-[520px]" />
            )
          ) : state.status === 'loading' ? (
            <Skeleton className="h-[460px] rounded-xl sm:h-[520px]" />
          ) : state.live.length ? (
            <LiveFloor lots={state.live} events={events} onConsumed={consumed} />
          ) : (
            <div className="grid h-[420px] place-items-center rounded-xl bg-[radial-gradient(ellipse_at_top,var(--accent-soft),transparent_65%)] px-6 text-center">
              <div>
                <p className="font-display text-3xl text-fg">The floor is quiet</p>
                <p className="mt-2 text-fg-muted">No auctions are live right now.</p>
                {state.next.length > 0 && (
                  <ul className="mx-auto mt-6 max-w-sm space-y-2 text-left">
                    {state.next.map((lot) => (
                      <li key={lot.auctionId}>
                        <Link
                          to={paths.auction(lot.auctionId)}
                          className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2 hover:border-line-strong"
                        >
                          <Thumb image={lot.image} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-fg">{lot.title}</span>
                            <span className="block text-xs text-fg-subtle">Opens {formatDateTime(lot.startTime)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Panel>

        <Panel
          eyebrow="Bids and results"
          title="On the floor"
          action={<LiveIndicator />}
          className="flex max-h-[480px] flex-col xl:max-h-[560px]"
        >
          <ActivityTimeline
            items={bidsOnly}
            fresh={feed.fresh}
            status={feed.status}
            filters={FLOOR_FILTERS}
            emptyText="Bids will appear here the moment they're placed."
          />
        </Panel>
      </div>
    </div>
  );
}
