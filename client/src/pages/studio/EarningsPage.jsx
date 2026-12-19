import { Link, useSearchParams } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { usePagedList } from '@/hooks/usePagedList';
import { artistsApi } from '@/features/artists/api';
import { SalesChart } from '@/features/studio/SalesChart';
import { paymentLabel } from '@/features/payments/paymentView';
import { LotRow, StatGrid } from '@/features/dashboard/components';
import { Badge, Button, Card, Chip, EmptyState, LoadMore, PageHeader, SectionHeading, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatDateTime, formatPrice } from '@/lib/format';

const FILTERS = [
  { id: 'all', label: 'All sales' },
  { id: 'paid', label: 'Paid' },
  { id: 'awaiting', label: 'Awaiting payment' },
  { id: 'refunded', label: 'Refunded' },
];

function stateLine(row) {
  if (row.paymentStatus === 'paid') {
    return `Paid ${row.paidAt ? formatDateTime(row.paidAt) : ''}${row.refunded ? ` · ${formatPrice(row.refunded)} refunded` : ''}`;
  }
  if (row.paymentStatus === 'awaiting') {
    const overdue = row.dueAt && new Date(row.dueAt).getTime() <= Date.now();
    return overdue ? 'The buyer’s payment is overdue' : `Buyer pays by ${formatDateTime(row.dueAt)}`;
  }
  if (row.paymentStatus === 'refunded') return 'Refunded to the buyer';
  return `Sold ${formatDateTime(row.endedAt)}`;
}

/**
 * What the artist's work has earned: received (paid, less refunds), waiting on buyers, and
 * refunded, the latest sales as a chart, and every sale with its payment state.
 */
export default function EarningsPage() {
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.id === params.get('status')) ?? FILTERS[0];
  const profile = useAsync((signal) => artistsApi.me(signal), []);
  const list = usePagedList(
    (page, signal) =>
      artistsApi.earnings({ page, limit: 12, ...(filter.id !== 'all' && { status: filter.id }) }, signal),
    [filter.id]
  );
  // the totals never change with the filter: keep the first ones while a filtered list loads
  const totals = list.meta?.totals;

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="Artist dashboard" title="Earnings" description="What your work has earned, and what's still on its way." />

      <StatGrid
        failed={list.status === 'error'}
        items={[
          { label: 'Received', value: totals ? formatPrice(totals.received) : undefined, hint: 'Paid, less refunds' },
          {
            label: 'Awaiting payment',
            value: totals ? formatPrice(totals.awaiting) : undefined,
            hint: totals ? `${totals.awaitingCount} ${totals.awaitingCount === 1 ? 'sale' : 'sales'}` : undefined,
          },
          { label: 'Refunded', value: totals ? formatPrice(totals.refunded) : undefined },
          { label: 'Paid sales', value: totals?.paidCount },
        ]}
      />

      <section className="space-y-4">
        <SectionHeading title="Recent sales" description="Final prices of your last sold pieces. Hover a bar for details." />
        <Card className="p-4 sm:p-6">
          {profile.data?.insights ? (
            <SalesChart sales={profile.data.insights.sales} />
          ) : profile.status === 'error' ? (
            <p className="py-16 text-center text-sm text-fg-subtle">We couldn't load your sales.</p>
          ) : (
            <Skeleton className="h-[220px] w-full" />
          )}
        </Card>
      </section>

      <section className="space-y-5">
        <SectionHeading title="Every sale" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show sales">
          {FILTERS.map((f) => (
            <Chip
              key={f.id}
              active={f.id === filter.id}
              aria-pressed={f.id === filter.id}
              onClick={() => setParams(f.id === 'all' ? {} : { status: f.id }, { replace: true })}
            >
              {f.label}
            </Chip>
          ))}
        </div>

        {list.status === 'loading' ? (
          <Skeleton className="h-64 w-full rounded-xl" />
        ) : list.status === 'error' && !list.items.length ? (
          <EmptyState
            as="h3"
            title="We couldn't load your sales"
            description={list.error?.message}
            action={
              <Button variant="outline" onClick={list.reload}>
                Try again
              </Button>
            }
          />
        ) : list.items.length ? (
          <>
            <Card className="px-4 sm:px-5">
              <ul className="divide-y divide-line">
                {list.items.map((row) => {
                  const badge = paymentLabel(row.paymentStatus);
                  return (
                    <LotRow
                      key={row.id}
                      to={paths.auction(row.auctionId)}
                      image={row.image}
                      title={row.title}
                      meta={
                        <>
                          <span className="tabular-nums text-fg">{formatPrice(row.price)}</span>
                          {row.buyer && <> · bought by {row.buyer}</>}
                        </>
                      }
                      aside={
                        <>
                          {row.paymentStatus !== 'none' && <Badge tone={badge.tone}>{badge.label}</Badge>}
                          {row.paymentStatus !== 'none' && (
                            <Button as={Link} to={paths.payment(row.auctionId)} size="sm" variant="ghost">
                              Details
                            </Button>
                          )}
                        </>
                      }
                    >
                      <p className="mt-0.5 text-xs text-fg-subtle">{stateLine(row)}</p>
                    </LotRow>
                  );
                })}
              </ul>
            </Card>
            <LoadMore list={list} />
          </>
        ) : (
          <EmptyState
            as="h3"
            title={filter.id === 'all' ? 'No sales yet' : 'Nothing here'}
            description={
              filter.id === 'all'
                ? 'When a collector wins one of your auctions, the sale shows here with its payment.'
                : 'No sales are in this state right now.'
            }
          />
        )}
      </section>
    </div>
  );
}
