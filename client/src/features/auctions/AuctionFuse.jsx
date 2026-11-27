import { useCountdown } from '@/hooks/useCountdown';
import { cn } from '@/lib/cn';

/** In the closing stretch the fuse rescales to this window so the burn is visible second by second. */
export const FINAL_WINDOW_MS = 5 * 60_000;

/**
 * Fraction of the fuse left (0–1). Over the whole auction it tracks time remaining; in the
 * final five minutes it re-anchors to those five minutes, so the last stretch visibly burns.
 */
export function fuseFraction(remainingMs, totalMs) {
  if (remainingMs <= 0) return 0;
  if (remainingMs <= FINAL_WINDOW_MS) return remainingMs / FINAL_WINDOW_MS;
  return Math.min(1, totalMs > 0 ? remainingMs / totalMs : 1);
}

/**
 * A burning fuse under the countdown: gold while there's time, ember-red in the final minute,
 * with a glowing spark at the tip. Purely decorative; the countdown itself is the accessible timer.
 */
export function AuctionFuse({ start, end }) {
  const c = useCountdown(end);
  const total = new Date(end).getTime() - new Date(start).getTime();
  const fraction = fuseFraction(c.remaining, total);
  const finalStretch = c.remaining > 0 && c.remaining <= FINAL_WINDOW_MS;

  return (
    <div aria-hidden="true" className="mt-5">
      <div className="relative h-1 rounded-full bg-white/[0.07]">
        <div
          className={cn(
            'absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-1000 ease-linear motion-reduce:transition-none',
            c.urgent ? 'bg-live' : 'bg-gradient-to-r from-gold-700 via-accent to-gold-300'
          )}
          style={{ width: `${fraction * 100}%` }}
        >
          {fraction > 0 && (
            <span
              className={cn(
                'absolute -right-1.5 top-1/2 size-3 -translate-y-1/2 rounded-full',
                c.urgent ? 'bg-live shadow-live' : 'bg-gold-200 shadow-glow',
                c.critical && 'motion-safe:animate-pulse'
              )}
            />
          )}
        </div>
      </div>
      {finalStretch && <p className="mt-2 text-[0.6875rem] uppercase tracking-[0.16em] text-live">Final minutes</p>}
    </div>
  );
}
