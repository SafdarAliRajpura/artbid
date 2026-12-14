import { useMemo } from 'react';
import { Alert, Button, LoadMore, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatAmount, formatDateTime, formatPrice } from '@/lib/format';
import { methodLabel } from '@/features/payments/paymentView';
import { groupPaymentsByPeriod } from './adminMath';
import { Frame } from './CoinJourneys';

const SEAL = {
  paid: { lines: ['Paid'], look: 'border-accent/70 text-accent bg-accent-soft' },
  partially_refunded: { lines: ['Part', 'refunded'], look: 'border-info/70 text-info bg-info/10' },
  refunded: { lines: ['Refunded'], look: 'border-info/70 text-info bg-info/10' },
  failed: { lines: ['Failed'], look: 'border-danger/70 text-danger bg-danger/10' },
};

/** A wax seal stamped on the receipt: gold for paid, blue for refunds, red for a failed checkout. */
function Seal({ status }) {
  const seal = SEAL[status] ?? SEAL.paid;
  return (
    <span
      className={cn(
        'receipt-seal pointer-events-none flex size-20 shrink-0 sm:size-[5.5rem] rotate-[-14deg] items-center justify-center rounded-full border-2 shadow-[0_2px_10px_rgb(0_0_0/0.18)] transition-transform duration-500 group-hover:rotate-[-4deg]',
        seal.look
      )}
    >
      <span className="flex size-[4.4rem] flex-col sm:size-[4.6rem] items-center justify-center rounded-full border border-dashed border-current text-center text-2xs font-bold uppercase leading-tight tracking-[0.12em]">
        <span aria-hidden="true" className="text-[0.5rem] opacity-70">
          ✦
        </span>
        {seal.lines.map((line) => (
          <span key={line} className={cn(line.length > 6 && 'tracking-[0.03em]')}>
            {line}
          </span>
        ))}
      </span>
    </span>
  );
}

function Receipt({ payment: p, onOpen, onRefund }) {
  const failed = p.status === 'failed';
  const open = (event) => {
    if (!event.target.closest('a, button')) onOpen(p);
  };
  const detail =
    failed && p.failureReason ? (
      <p className="truncate text-danger" title={p.failureReason}>
        {p.failureReason}
      </p>
    ) : p.duplicate ? (
      <p>Paid twice: the extra payment was refunded automatically</p>
    ) : p.reference ? (
      <code className="block truncate font-mono text-2xs">{p.reference}</code>
    ) : null;

  return (
    <article
      onClick={open}
      className="group relative cursor-pointer overflow-hidden rounded-xl border border-line bg-surface shadow-card transition-[border-color,box-shadow,translate] duration-300 ease-gallery hover:-translate-y-0.5 hover:border-line-strong hover:shadow-frame"
    >
      {/* a thin gilt edge along the top, like the head of a printed receipt */}
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r',
          failed ? 'from-transparent via-danger/50 to-transparent' : 'from-transparent via-accent/70 to-transparent'
        )}
      />
      <div className="flex items-start gap-4 p-4 sm:p-5">
        <Frame image={p.image} title={p.title} />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpen(p)}
            className="block max-w-full truncate text-left font-display text-lg leading-snug text-fg transition-colors hover:text-accent focus-visible:text-accent"
          >
            {p.title}
          </button>
          {p.artist && <p className="truncate text-sm text-fg-muted">by {p.artist}</p>}
          <p className="mt-2 truncate text-sm">
            <span className="text-fg-subtle">{failed ? 'Tried by' : 'Bought by'}</span>{' '}
            <span className="text-fg">{p.buyer?.name ?? 'a deleted account'}</span>
          </p>
          {p.buyer?.email && (
            <a
              href={`mailto:${p.buyer.email}`}
              className="block truncate text-xs text-fg-subtle hover:text-accent max-sm:py-1.5"
              title={p.buyer.email}
            >
              {p.buyer.email}
            </a>
          )}
        </div>
        <Seal status={p.status} />
      </div>

      {/* the tear-off line, with a notch cut into each side */}
      <div aria-hidden="true" className="relative mx-4 border-t border-dashed border-line-strong sm:mx-5">
        <span className="absolute -left-6 top-0 size-5 -translate-y-1/2 rounded-full border border-line bg-canvas sm:-left-7" />
        <span className="absolute -right-6 top-0 size-5 -translate-y-1/2 rounded-full border border-line bg-canvas sm:-right-7" />
      </div>

      <div className="flex items-end gap-4 px-4 py-3 sm:px-5">
        <div className="shrink-0">
          <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-fg-subtle">
            {failed ? 'Attempted' : 'Total'}
          </p>
          <p
            className={cn(
              'font-display text-2xl leading-tight tabular-nums',
              failed ? 'text-fg-subtle line-through decoration-1' : 'text-accent'
            )}
          >
            {formatPrice(p.amount)}
          </p>
          {p.amountRefunded > 0 && (
            <p className="text-xs tabular-nums text-info">−{formatAmount(p.amountRefunded)} refunded</p>
          )}
        </div>
        <div className="min-w-0 flex-1 text-xs text-fg-subtle">
          <p className="truncate">
            {[p.method && methodLabel(p.method), formatDateTime(p.paidAt ?? p.createdAt)].filter(Boolean).join(' · ')}
          </p>
          {detail}
        </div>
        {p.refundable > 0 && (
          <Button size="sm" variant="ghost" onClick={() => onRefund(p)} aria-label={`Refund the payment for ${p.title}`}>
            Refund
          </Button>
        )}
      </div>
    </article>
  );
}

/**
 * Payments as auction-house receipts, grouped by when they were paid: a gilt-framed lot, who bought it, the total
 * in gold and a wax seal for how it ended. Click a receipt for its webhook events and refunds.
 */
export function SaleReceipts({ list, empty, onOpen, onRefund }) {
  const groups = useMemo(() => groupPaymentsByPeriod(list.items), [list.items]);

  if (list.status === 'loading' && !list.items.length) {
    return (
      <div className="grid gap-4 *:min-w-0 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-44 rounded-xl" />
        ))}
      </div>
    );
  }
  if (list.status === 'error' && !list.items.length) {
    return (
      <Alert>
        {list.error?.message || "Couldn't load the payments."}{' '}
        <Button variant="ghost" size="sm" onClick={list.reload}>
          Try again
        </Button>
      </Alert>
    );
  }
  if (!list.items.length) {
    return (
      <p className="rounded-xl border border-dashed border-line-strong px-6 py-14 text-center text-fg-muted">{empty}</p>
    );
  }

  return (
    <div className="space-y-8">
      {groups.map((group, index) => {
        // newest first: only the last group on screen can carry on into the next page
        const partial = list.hasMore && index === groups.length - 1;
        return (
          <section key={group.key} aria-label={group.label}>
            <div className="mb-3 flex items-center gap-3">
              <h3 className="font-display text-xl text-fg">{group.label}</h3>
              <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-accent/50 to-transparent" />
              <p className="text-sm tabular-nums text-fg-muted">
                {group.sales ? (
                  <>
                    <span className="text-accent">{formatPrice(group.total)}</span> from {group.sales} sale
                    {group.sales === 1 ? '' : 's'}
                    {partial && ' so far'}
                    {group.refunded > 0 && <span className="text-info"> · {formatAmount(group.refunded)} refunded</span>}
                  </>
                ) : (
                  partial ? 'No sales loaded yet' : 'No sales'
                )}
              </p>
            </div>
            <div className="grid gap-4 *:min-w-0 lg:grid-cols-2" data-reveal-stagger>
              {group.items.map((p) => (
                <Receipt key={p.id} payment={p} onOpen={onOpen} onRefund={onRefund} />
              ))}
            </div>
          </section>
        );
      })}
      <p className="text-center text-xs text-fg-subtle">
        Showing {list.items.length} of {list.meta?.total ?? list.items.length}
      </p>
      <LoadMore list={list} />
    </div>
  );
}
