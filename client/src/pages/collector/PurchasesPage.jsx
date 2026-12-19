import { Link } from 'react-router';
import { usePagedList } from '@/hooks/usePagedList';
import { usersApi } from '@/features/users/api';
import { dueText, methodLabel, paymentLabel } from '@/features/payments/paymentView';
import { LotRow, StatGrid } from '@/features/dashboard/components';
import { Badge, Button, Card, EmptyState, LoadMore, PageHeader, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatDateTime, formatPrice } from '@/lib/format';
import { mediumLabel } from '@/lib/media';

function PaymentLine({ row }) {
  if (row.paymentStatus === 'awaiting') {
    const overdue = row.dueAt && new Date(row.dueAt).getTime() <= Date.now();
    return <span className={overdue ? 'text-danger' : 'text-warning'}>{dueText(row.dueAt) || 'Payment due'}</span>;
  }
  if (row.paymentStatus === 'paid') {
    return (
      <>
        Paid {row.paidAt ? formatDateTime(row.paidAt) : ''}
        {row.method && ` · ${methodLabel(row.method)}`}
        {row.refunded > 0 && <span className="text-fg-subtle"> · {formatPrice(row.refunded)} refunded</span>}
      </>
    );
  }
  if (row.paymentStatus === 'refunded') return <>Refunded in full</>;
  return <>Won {formatDateTime(row.endedAt)}</>;
}

/**
 * Every lot the collector has won: what they paid, what's still due (with a pay button) and a
 * receipt for each paid one (the payment page doubles as the receipt).
 */
export default function PurchasesPage() {
  const list = usePagedList((page, signal) => usersApi.purchases({ page, limit: 12 }, signal), []);
  const totals = list.meta?.totals;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Collector dashboard"
        title="Purchases"
        description="Everything you've won, what's left to pay, and your receipts."
      />

      <StatGrid
        columns={3}
        failed={list.status === 'error'}
        items={[
          { label: 'Works won', value: totals?.won },
          { label: 'Spent', value: totals ? formatPrice(totals.spent) : undefined, hint: 'Paid, less refunds' },
          {
            label: 'Still to pay',
            value: totals ? formatPrice(totals.awaiting) : undefined,
            hint: totals ? `${totals.awaitingCount} ${totals.awaitingCount === 1 ? 'lot' : 'lots'}` : undefined,
          },
        ]}
      />

      {list.status === 'loading' ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : list.status === 'error' && !list.items.length ? (
        <EmptyState
          title="We couldn't load your purchases"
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
                    to={row.artworkId ? paths.artwork(row.artworkId) : undefined}
                    image={row.image}
                    title={row.title}
                    meta={
                      <>
                        {row.artist && (
                          <>
                            by{' '}
                            <Link to={paths.artist(row.artist.slug)} className="hover:text-accent">
                              {row.artist.name}
                            </Link>
                            {row.medium && ` · ${mediumLabel(row.medium)}`}
                            {' · '}
                          </>
                        )}
                        <span className="tabular-nums text-fg">{formatPrice(row.price)}</span>
                      </>
                    }
                    aside={
                      <>
                        {row.paymentStatus !== 'none' && <Badge tone={badge.tone}>{badge.label}</Badge>}
                        {row.paymentStatus === 'awaiting' ? (
                          <Button as={Link} to={paths.payment(row.auctionId)} size="sm">
                            Pay now
                          </Button>
                        ) : row.paymentStatus !== 'none' ? (
                          <Button as={Link} to={paths.payment(row.auctionId)} size="sm" variant="ghost">
                            Receipt
                          </Button>
                        ) : null}
                      </>
                    }
                  >
                    <p className="mt-0.5 text-xs text-fg-subtle">
                      <PaymentLine row={row} />
                    </p>
                  </LotRow>
                );
              })}
            </ul>
          </Card>
          <LoadMore list={list} />
        </>
      ) : (
        <EmptyState
          title="No purchases yet"
          description="When you win an auction, it shows here with its payment and receipt."
          action={
            <Button as={Link} to={paths.auctions}>
              Browse auctions
            </Button>
          }
        />
      )}
    </div>
  );
}
