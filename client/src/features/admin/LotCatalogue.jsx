import { Alert, AuctionStatusBadge, Badge, Button, LoadMore, Skeleton } from '@/components/ui';
import { useCountdown } from '@/hooks/useCountdown';
import { cn } from '@/lib/cn';
import { formatDateTime, formatPrice } from '@/lib/format';
import { responsiveImage } from '@/lib/images';
import { lotPrice, shortLeft } from './adminMath';
import { Icon } from './icons';
import { PaymentBadge } from './listing';

/** "Ends in 2h 14m", ticking each second; red in the last minute. */
function TimeLeft({ endTime }) {
  const c = useCountdown(endTime);
  if (c.isOver) return <span className="text-fg-subtle">Closing…</span>;
  return (
    <span className={cn('tabular-nums', c.urgent ? 'text-danger' : 'text-fg')}>
      <span className="text-fg-subtle">Ends in </span>
      {shortLeft(c.remaining)}
    </span>
  );
}

/** The card's last line: time left, when it opens, who won and whether they paid, or why it stopped. */
function LotFooter({ lot: a }) {
  if (a.status === 'live') {
    return (
      <>
        <Icon name="clock" className="size-4 shrink-0 text-live" />
        <TimeLeft endTime={a.endTime} />
      </>
    );
  }
  if (a.status === 'scheduled') {
    return (
      <>
        <Icon name="clock" className="size-4 shrink-0 text-fg-subtle" />
        <span className="truncate">
          <span className="text-fg-subtle">Opens </span>
          <span className="text-fg">{formatDateTime(a.startTime)}</span>
        </span>
      </>
    );
  }
  if (a.status === 'cancelled') {
    return (
      <span className="truncate text-fg-subtle" title={a.cancelReason || undefined}>
        {a.cancelledBy === 'admin'
          ? `Cancelled by an admin${a.cancelReason ? `: ${a.cancelReason}` : ''}`
          : 'Cancelled by the artist'}
      </span>
    );
  }
  if (!a.leader) return <span className="text-fg-subtle">Closed without a sale</span>;
  return (
    <>
      <span className="min-w-0 flex-1 truncate">
        <span className="text-fg-subtle">Won by </span>
        <span className="text-fg">{a.leader}</span>
      </span>
      {a.overdue ? (
        <Badge tone="danger">Overdue</Badge>
      ) : (
        // lots won before payments were tracked can still be paid: they're awaiting too
        <PaymentBadge status={a.paymentStatus === 'none' ? 'awaiting' : a.paymentStatus} />
      )}
    </>
  );
}

function LotCard({ lot: a, onOpen, onCancel }) {
  const price = lotPrice(a);
  const live = a.status === 'live';
  const open = (event) => {
    if (!event.target.closest('a, button')) onOpen(a);
  };
  return (
    <article
      onClick={open}
      className={cn(
        'group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-surface shadow-card transition-[border-color,box-shadow,translate] duration-300 ease-gallery hover:-translate-y-1 hover:shadow-frame',
        a.overdue
          ? 'border-danger/40'
          : live
            ? 'border-live/30 hover:border-live/50'
            : 'border-line hover:border-line-strong'
      )}
    >
      {/* the work, matted, in a thin gilt frame */}
      <div className="relative bg-[color-mix(in_oklab,var(--surface)_70%,var(--canvas))] p-4">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[3px] bg-hover shadow-[0_10px_24px_-10px_rgb(0_0_0/0.6)] ring-[3px] ring-[#c9a24d]/70 ring-offset-2 ring-offset-transparent">
          {a.image?.url ? (
            <img
              {...responsiveImage(a.image, {
                width: 420,
                sizes: '(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 90vw',
              })}
              alt={a.title}
              loading="lazy"
              className={cn(
                'size-full object-cover transition-transform duration-700 ease-gallery group-hover:scale-[1.04]',
                a.status === 'cancelled' && 'grayscale'
              )}
            />
          ) : null}
        </div>
        <div className="absolute left-6 top-6 flex flex-wrap gap-1.5">
          <AuctionStatusBadge status={a.status} className="bg-surface/90 backdrop-blur" />
          {a.artworkHidden && (
            <Badge tone="warning" className="bg-surface/90 backdrop-blur">
              Hidden
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-1">
        <p className="truncate text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
          {a.artist || 'Unknown artist'}
        </p>
        <button
          type="button"
          onClick={() => onOpen(a)}
          className="mt-1 block max-w-full truncate text-left font-display text-xl leading-snug text-fg transition-colors hover:text-accent focus-visible:text-accent"
        >
          {a.title}
        </button>

        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[0.625rem] font-semibold uppercase tracking-[0.18em] text-fg-subtle">{price.label}</p>
            <p
              className={cn(
                'font-display text-2xl leading-tight tabular-nums',
                a.status === 'cancelled' ? 'text-fg-subtle' : 'text-accent'
              )}
            >
              {formatPrice(price.amount)}
            </p>
          </div>
          <p className="pb-1 text-sm tabular-nums text-fg-muted">
            {a.bidCount} bid{a.bidCount === 1 ? '' : 's'}
          </p>
        </div>

        <span aria-hidden="true" className="flex-1" />
        <div className="mt-3 flex min-h-11 items-center gap-2 border-t border-line pt-3 text-sm">
          <LotFooter lot={a} />
          {['scheduled', 'live'].includes(a.status) && (
            <Button size="sm" variant="ghost-danger" className="ml-auto" onClick={() => onCancel(a)} aria-label={`Cancel the auction of ${a.title}`}>
              Cancel
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Every auction as a page from a sale catalogue: the work matted in a gilt frame, the artist and
 * title, the price in gold with its bids, and a last line that says where the lot stands.
 */
export function LotCatalogue({ list, empty, onOpen, onCancel }) {
  if (list.status === 'loading' && !list.items.length) {
    return (
      <div className="grid gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-96 rounded-xl" />
        ))}
      </div>
    );
  }
  if (list.status === 'error' && !list.items.length) {
    return (
      <Alert>
        {list.error?.message || "Couldn't load the auctions."}{' '}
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
    <div className="space-y-6">
      <div className="grid gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-3" data-reveal-stagger>
        {list.items.map((a) => (
          <LotCard key={a.id} lot={a} onOpen={onOpen} onCancel={onCancel} />
        ))}
      </div>
      <p className="text-center text-xs text-fg-subtle">
        Showing {list.items.length} of {list.meta?.total ?? list.items.length}
      </p>
      <LoadMore list={list} />
    </div>
  );
}
