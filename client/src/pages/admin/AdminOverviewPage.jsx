import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Alert, Avatar, Button, Skeleton } from '@/components/ui';
import { formatPrice } from '@/lib/format';
import { mediumLabel } from '@/lib/media';
import { greeting } from '@/features/studio/insights';
import { adminApi } from '@/features/admin/api';
import { compactRupees } from '@/features/admin/adminMath';
import { ActivityFeed, DeltaPill, KpiCard, Panel, Tabs, Thumb } from '@/features/admin/components';
import { AreaChart, DayBars, RankBars } from '@/features/admin/charts';
import { Vault } from '@/features/admin/Vault';
import { WelcomeSeal } from '@/features/admin/WelcomeSeal';
import { useActivityFeed } from '@/features/admin/useActivityFeed';
import { Icon } from '@/features/admin/icons';

const RANGES = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

const pct = (n) => `${Math.round(n)}%`;

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}

/** /admin — ArtBid at a glance: key numbers, the Vault, trends, top sellers and the live feed. */
export default function AdminOverviewPage() {
  usePageMeta({ title: 'Dashboard' });
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const overview = useAsync((signal) => adminApi.overview(days, signal), [days]);
  const data = overview.data;

  // live: bids tick the counters straight away; sales, sign-ups and endings refresh the numbers
  const refreshTimer = useRef(null);
  const onItem = useCallback(
    (item) => {
      if (item.type === 'bid') {
        overview.setData((d) =>
          d
            ? { ...d, kpis: { ...d.kpis, bids: { ...d.kpis.bids, value: d.kpis.bids.value + 1, today: d.kpis.bids.today + 1 } } }
            : d
        );
        return;
      }
      if (['payment', 'signup', 'auction_ended', 'auction_started', 'auction_cancelled', 'refund'].includes(item.type)) {
        clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(() => overview.reload(), 1500);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  useEffect(() => () => clearTimeout(refreshTimer.current), []);
  const feed = useActivityFeed({ onItem });

  const mediums = useMemo(
    () => (data?.mediums ?? []).map((m) => ({ label: mediumLabel(m.medium), value: m.total, note: `${m.count} sold` })),
    [data]
  );

  const first = user.name.split(' ')[0];
  const k = data?.kpis;

  return (
    <div className="space-y-6">
      {/* welcome */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-accent/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <WelcomeSeal className="size-24 shrink-0 sm:size-28" />
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-accent">ArtBid control room</p>
            <h1 className="mt-2 text-display-md text-balance">
              {greeting()}, {first}
            </h1>
            <p className="mt-2 text-fg-muted">
              {k ? (
                <>
                  {k.live.value} auction{k.live.value === 1 ? '' : 's'} live now, {k.bids.today} bid
                  {k.bids.today === 1 ? '' : 's'} today
                  {data.totals.openMessages ? (
                    <>
                      {' '}
                      and{' '}
                      <Link to={paths.adminMessages} className="text-accent underline-offset-4 hover:underline">
                        {data.totals.openMessages} message{data.totals.openMessages === 1 ? '' : 's'} waiting
                      </Link>
                    </>
                  ) : null}
                  .
                </>
              ) : (
                'Gathering the numbers…'
              )}
            </p>
          </div>
          <Tabs label="Time range" value={days} onChange={setDays} options={RANGES} />
        </div>
      </section>

      {overview.status === 'error' && (
        <Alert>
          Couldn't load the dashboard.{' '}
          <Button variant="ghost" size="sm" onClick={overview.reload}>
            Try again
          </Button>
        </Alert>
      )}

      {!data && overview.status === 'loading' ? (
        <OverviewSkeleton />
      ) : data ? (
        <>
          {/* key numbers */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3" data-reveal-stagger>
            <KpiCard
              label="Sales"
              icon="coin"
              value={k.sales.value}
              format={formatPrice}
              sub={`${k.sales.lots} paid lot${k.sales.lots === 1 ? '' : 's'}`}
            >
              <DeltaPill value={k.sales.value} previous={k.sales.previous} days={days} />
            </KpiCard>
            <KpiCard
              label="Awaiting payment"
              icon="payments"
              value={k.awaiting.value}
              format={formatPrice}
              sub={
                k.awaiting.lots
                  ? `${k.awaiting.lots} winner${k.awaiting.lots === 1 ? '' : 's'} still to pay`
                  : 'Every winner has paid'
              }
            >
              {k.awaiting.overdue > 0 && (
                <Link
                  to={`${paths.adminAuctions}?overdue=true`}
                  className="inline-flex items-center gap-1 text-xs text-danger underline-offset-4 hover:underline"
                >
                  {k.awaiting.overdue} past the deadline · remind or pass on
                </Link>
              )}
            </KpiCard>
            <KpiCard label="Live auctions" icon="live" value={k.live.value} sub={`${k.live.scheduled} more scheduled`}>
              <Link
                to={paths.adminLive}
                className="inline-flex items-center gap-1 text-xs text-accent underline-offset-4 hover:underline"
              >
                Watch the live floor <Icon name="site" className="size-3.5" />
              </Link>
            </KpiCard>
            <KpiCard label="Bids" icon="bid" value={k.bids.value} sub={`${k.bids.today} today`}>
              <DeltaPill value={k.bids.value} previous={k.bids.previous} days={days} />
            </KpiCard>
            <KpiCard label="New members" icon="signup" value={k.newUsers.value} sub="Artists and collectors who joined">
              <DeltaPill value={k.newUsers.value} previous={k.newUsers.previous} days={days} />
            </KpiCard>
            <KpiCard
              label="Sell-through"
              icon="hammer"
              value={k.sellThrough.value}
              format={pct}
              sub={
                k.sellThrough.ended
                  ? `${k.sellThrough.sold} of ${k.sellThrough.ended} ended auctions sold`
                  : 'No auctions ended in this period'
              }
            />
          </div>

          {/* the vault + live feed */}
          <div className="grid gap-6 xl:grid-cols-3">
            <Panel
              className="xl:col-span-2"
              eyebrow="Sales by day"
              title="The Vault"
              action={<p className="font-display text-2xl tabular-nums text-accent">{formatPrice(k.sales.value)}</p>}
            >
              <Vault series={data.series} />
            </Panel>
            <Panel eyebrow="As it happens" title="Live activity" className="flex flex-col xl:max-h-[470px]">
              <div className="-mx-2 min-h-0 flex-1 overflow-y-auto pb-6 [mask-image:linear-gradient(to_bottom,black_calc(100%-3rem),transparent)]">
                {feed.status === 'loading' ? (
                  <div className="space-y-2 px-2">
                    {Array.from({ length: 6 }, (_, i) => (
                      <Skeleton key={i} className="h-12" />
                    ))}
                  </div>
                ) : (
                  <ActivityFeed items={feed.items.slice(0, 25)} freshKeys={feed.fresh} />
                )}
              </div>
            </Panel>
          </div>

          {/* trends */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel eyebrow="Per day" title="Bids">
              <AreaChart series={data.series} field="bids" label="Bids per day" />
            </Panel>
            <Panel eyebrow="Per day" title="New members">
              <DayBars
                series={data.series}
                field="signups"
                label="New members per day"
                height={200}
                format={(n) => (Number.isInteger(n) ? String(n) : '')}
                detail={(d) => `joined that day`}
              />
            </Panel>
          </div>

          {/* who and what sells */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel eyebrow="Paid sales" title="By medium">
              <RankBars rows={mediums} />
            </Panel>
            <Panel eyebrow="Paid sales" title="Top artists">
              {data.topArtists.length ? (
                <ol className="space-y-3" data-reveal-stagger>
                  {data.topArtists.map((a, i) => (
                    <li key={a.slug || i} className="flex items-center gap-3">
                      <span className="w-5 text-right font-display text-lg text-fg-subtle">{i + 1}</span>
                      <Avatar name={a.name} src={a.avatarUrl} />
                      <Link to={paths.artist(a.slug)} className="min-w-0 flex-1 truncate text-sm text-fg hover:text-accent">
                        {a.name}
                      </Link>
                      <span className="text-right text-sm tabular-nums text-fg">
                        {compactRupees(a.total)}
                        <span className="block text-xs text-fg-subtle">
                          {a.count} sale{a.count === 1 ? '' : 's'}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-6 text-center text-sm text-fg-subtle">No paid sales in this period yet.</p>
              )}
            </Panel>
            <Panel eyebrow="Highest prices" title="Top lots">
              {data.topLots.length ? (
                <ol className="space-y-3" data-reveal-stagger>
                  {data.topLots.map((lot) => (
                    <li key={lot.auctionId}>
                      <Link to={paths.auction(lot.auctionId)} className="group flex items-center gap-3">
                        <Thumb image={lot.image} className="transition-transform duration-300 group-hover:scale-105" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-fg group-hover:text-accent">{lot.title}</span>
                          <span className="block text-xs text-fg-subtle">
                            {lot.artist} · {lot.bids} bids
                          </span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums text-fg">{compactRupees(lot.price)}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-6 text-center text-sm text-fg-subtle">No lots sold in this period yet.</p>
              )}
            </Panel>
          </div>

          {/* the house */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" data-reveal-stagger>
            {[
              { label: 'Collectors', value: data.totals.collectors, to: `${paths.adminUsers}?role=bidder` },
              { label: 'Artists', value: data.totals.artists, to: `${paths.adminUsers}?role=artist` },
              { label: 'Artworks', value: data.totals.artworks, to: paths.adminArtworks },
              { label: 'Hidden artworks', value: data.totals.hiddenArtworks, to: `${paths.adminArtworks}?hidden=true` },
              { label: 'Open messages', value: data.totals.openMessages, to: paths.adminMessages },
            ].map((t) => (
              <Link
                key={t.label}
                to={t.to}
                className="rounded-xl border border-line bg-surface px-4 py-3 transition-colors hover:border-line-strong"
              >
                <p className="text-xs text-fg-subtle">{t.label}</p>
                <p className="mt-1 font-display text-2xl tabular-nums text-fg">{t.value.toLocaleString('en-IN')}</p>
              </Link>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
