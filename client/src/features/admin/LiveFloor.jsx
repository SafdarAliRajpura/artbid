import { useEffect, useRef, useState } from 'react';
import { serverNow } from '@/lib/clock';
import { formatDuration, formatPrice } from '@/lib/format';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/lib/cn';
import { Thumb } from './components';
import { heat } from './adminMath';
import { useAdminScene, useWants3D } from './hooks';
import { usePanel } from './panels';

/**
 * The Live floor as cards with the same live numbers: the whole view with reduced motion or no
 * WebGL, and the keyboard and screen-reader route beside the 3D floor. A card opens the lot's
 * admin panel (where Cancel and the room link live).
 */
function FloorCards({ lots, flashes }) {
  const now = useNow(1000);
  const { open } = usePanel();
  return (
    <ul className="grid gap-3 *:min-w-0 md:grid-cols-2" data-reveal-stagger>
      {lots.map((lot) => {
        const left = new Date(lot.endTime).getTime() - now;
        const warmth = lot.status === 'live' ? heat(lot.endTime, now) : 0;
        return (
          <li key={lot.auctionId}>
            <button
              type="button"
              onClick={() => open('auction', lot.auctionId)}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border bg-surface p-3 text-left transition-colors hover:border-line-strong',
                flashes.has(lot.auctionId) ? 'border-accent motion-safe:animate-bid-flash' : 'border-line'
              )}
              style={{ boxShadow: warmth > 0.5 ? `0 0 0 1px rgb(255 162 74 / ${warmth * 0.5})` : undefined }}
            >
              <Thumb image={lot.image} px={56} className="size-14" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-fg">{lot.title}</span>
                <span className="block text-xs text-fg-subtle">{lot.artist}</span>
              </span>
              <span className="text-right">
                <span className="block font-semibold tabular-nums text-fg">{formatPrice(lot.currentPrice)}</span>
                <span className="block text-xs text-fg-subtle">
                  {lot.status === 'live'
                    ? left > 0
                      ? `${formatDuration(left)} left`
                      : 'Closing'
                    : lot.status === 'cancelled'
                      ? 'Cancelled'
                      : lot.bidCount > 0
                        ? 'Sold'
                        : 'Ended'}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Every live auction on a lit plinth in 3D. `lots` is the current list; `events` is a queue of
 * { kind: 'bid' | 'end', ... } the page pushes as the socket reports them.
 */
export function LiveFloor({ lots, events, onConsumed, height = 'h-[360px] sm:h-[520px]' }) {
  const wants3D = useWants3D();
  const { open } = usePanel();
  const ref = useRef(null);
  const [hover, setHover] = useState(null);
  const [flashes, setFlashes] = useState(new Set());
  const { sceneRef, status } = useAdminScene(
    ref,
    () =>
      Promise.all([import('./three/LiveFloorScene'), import('./three/base')]).then(([m, b]) => ({
        Scene: m.LiveFloorScene,
        webglAvailable: b.webglAvailable,
      })),
    { lots, now: serverNow, reducedMotion: !wants3D, onSelect: (id) => open('auction', id), onHover: setHover },
    { enabled: wants3D }
  );

  useEffect(() => {
    sceneRef.current?.setLots(lots);
  }, [lots, sceneRef, status]);

  useEffect(() => {
    if (!events.length) return;
    for (const event of events) {
      if (event.kind === 'bid') {
        sceneRef.current?.bid(event);
        setFlashes((s) => new Set(s).add(event.auctionId));
        setTimeout(
          () =>
            setFlashes((s) => {
              const next = new Set(s);
              next.delete(event.auctionId);
              return next;
            }),
          1200
        );
      }
      if (event.kind === 'end') sceneRef.current?.end(event);
    }
    onConsumed();
  }, [events, onConsumed, sceneRef]);

  const flat = !wants3D || status === 'unsupported' || status === 'error';
  if (flat) return <FloorCards lots={lots} flashes={flashes} />;

  return (
    <div className="relative">
      <div
        ref={ref}
        className={cn('overflow-hidden rounded-xl', height)}
        role="img"
        aria-label={`${lots.length} live auction${lots.length === 1 ? '' : 's'} on plinths. Click one to open it; the same lots are listed below.`}
      />
      {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-xl bg-hover" />}
      {hover && !hover.behind && (
        <div
          className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 -translate-y-full rounded-lg border border-line-strong bg-surface-raised/95 p-3 text-xs shadow-frame backdrop-blur"
          style={{ left: hover.x, top: hover.y - 8 }}
        >
          <p className="truncate text-sm text-fg">{hover.lot.title}</p>
          <p className="text-fg-subtle">by {hover.lot.artist}</p>
          <p className="mt-1.5 tabular-nums text-fg">
            {formatPrice(hover.lot.currentPrice)} · {hover.lot.bidCount} bid{hover.lot.bidCount === 1 ? '' : 's'}
            {hover.lot.viewers ? ` · ${hover.lot.viewers} watching` : ''}
          </p>
          <p className="mt-0.5 text-fg-subtle">Click to open its panel</p>
        </div>
      )}
      {lots.length > 0 && (
        <details className="group mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-fg-muted hover:text-fg">
            <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
            The same lots as a list ({lots.length})
          </summary>
          <div className="mt-3">
            <FloorCards lots={lots} flashes={flashes} />
          </div>
        </details>
      )}
    </div>
  );
}
