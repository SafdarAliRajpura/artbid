import { Button } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { formatPrice } from '@/lib/format';
import { mediumLabel } from '@/lib/media';
import { aiApi } from './api';

/**
 * On the auction form: what similar works sold for on ArtBid, and an opening bid a little
 * under that, with a button to use it. Nothing shows until something has sold.
 */
export function PriceGuide({ medium, onUse, current }) {
  const guide = useAsync((signal) => aiApi.priceGuide(medium, signal), [medium]);
  const g = guide.data;
  if (guide.status !== 'success' || !g) return null;

  const what = g.sameMedium ? `${mediumLabel(medium).toLowerCase()} sales` : 'sales on ArtBid';
  const using = Number(current) === g.suggested;
  return (
    <div className="rounded-xl border border-line bg-surface p-4 text-sm">
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
        Price guide · from {g.sales} {what}
      </p>
      <p className="mt-2 text-fg-muted">
        Most sold for{' '}
        <span className="tabular-nums text-fg">
          {formatPrice(g.low)}–{formatPrice(g.high)}
        </span>{' '}
        (middle <span className="tabular-nums text-fg">{formatPrice(g.median)}</span>). Opening at around{' '}
        <span className="tabular-nums text-accent">{formatPrice(g.suggested)}</span> leaves room for bidding to climb.
      </p>
      <Button
        type="button"
        size="sm"
        variant={using ? 'ghost' : 'outline'}
        className="mt-3"
        disabled={using}
        onClick={() => onUse(String(g.suggested))}
      >
        {using ? 'Using the suggested price' : `Use ${formatPrice(g.suggested)}`}
      </Button>
    </div>
  );
}
