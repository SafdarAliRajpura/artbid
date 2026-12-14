import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Skeleton } from '@/components/ui';
import { serverNow } from '@/lib/clock';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { useNow } from '@/hooks/useNow';
import { adminApi } from './api';
import { clockLayout, clockWhen } from './adminMath';
import { Panel, Thumb } from './components';
import { useAdminScene, useNarrow, useWants3D } from './hooks';
import { useReloadOn } from './listing';

const REFRESH_MS = 120_000;

const RINGS = [
  { key: 'next', label: 'Next 24 hours', ring: 'Middle ring', mark: 'border-solid' },
  { key: 'later', label: 'Later this week', ring: 'Outer ring', mark: 'border-dashed' },
  { key: 'past', label: 'Closed in the last day', ring: 'Inner ring', mark: 'border-dotted' },
];

/** What a lot fetched or fetches: "₹42,000 · 7 bids", "Starts at ₹15,000", "Sold for ₹27,000". */
function priceLine(lot) {
  if (lot.status === 'scheduled') return `Starts at ${formatPrice(lot.price)}`;
  if (lot.status === 'ended') return lot.sold ? `Sold for ${formatPrice(lot.price)}` : 'Closed without a sale';
  return `${formatPrice(lot.price)} · ${lot.bids} bid${lot.bids === 1 ? '' : 's'}`;
}

/** The lots and the clock's numbers: fetched on mount, every two minutes, and when an auction changes. */
function useClockData() {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const controller = useRef(null);
  const load = useCallback(() => {
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    adminApi
      .auctionClock(ctrl.signal)
      .then((data) => setState({ status: 'ready', data, error: null }))
      .catch((error) => {
        if (ctrl.signal.aborted) return;
        setState((s) => ({ ...s, status: s.data ? 'ready' : 'error', error }));
      });
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      clearInterval(timer);
      controller.current?.abort();
    };
  }, [load]);
  useReloadOn('auctions', load);
  return { ...state, reload: load };
}

/** The legend: what each ring means, what the glow means, and the sold dot. */
function Legend({ counts }) {
  return (
    <ul className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-fg-muted">
      {RINGS.map((r) => (
        <li key={r.key} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn('size-3.5 rounded-full border-2 border-accent/80', r.mark)} />
          <span>
            <span className="text-fg">{r.ring}</span> · {r.label.toLowerCase()}
            {counts && <span className="tabular-nums text-fg-subtle"> ({counts[r.key]})</span>}
          </span>
        </li>
      ))}
      <li className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-2 w-8 rounded-full bg-gradient-to-r from-[#bfd0ff] via-[#e9cf8f] to-[#ffa24a]"
        />
        <span>Warmer glow: closes sooner</span>
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#c0262d]" />
        <span>Sold</span>
      </li>
    </ul>
  );
}

/** Phones, reduced motion and no WebGL: the same lots as three short lists. */
function ClockLists({ lots, onOpen }) {
  const now = useNow(30_000);
  return (
    <div className="grid gap-5 *:min-w-0 md:grid-cols-3">
      {RINGS.map((r) => {
        const members = lots
          .filter((l) => l.ring === r.key)
          .sort((a, b) => (r.key === 'past' ? b.at - a.at : a.at - b.at));
        return (
          <section key={r.key} aria-label={r.label} className="min-w-0">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-fg">
              <span aria-hidden="true" className={cn('size-3 rounded-full border-2 border-accent/80', r.mark)} />
              {r.label}
              <span className="font-sans font-normal tabular-nums text-fg-subtle">{members.length}</span>
            </h3>
            {members.length ? (
              <ul className="space-y-1.5">
                {members.slice(0, 6).map((lot) => (
                  <li key={lot.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(lot.id)}
                      className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface p-2 text-left transition-colors hover:border-line-strong"
                    >
                      <Thumb
                        image={lot.image}
                        alt=""
                        px={40}
                        className={cn('size-10', lot.ring === 'past' && 'opacity-60')}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-fg">{lot.title}</span>
                        <span className="block truncate text-xs text-fg-subtle">{clockWhen(lot, now)}</span>
                      </span>
                      {lot.sold && <span role="img" aria-label="Sold" className="size-2.5 shrink-0 rounded-full bg-[#c0262d]" />}
                    </button>
                  </li>
                ))}
                {members.length > 6 && <li className="px-2 text-xs text-fg-subtle">and {members.length - 6} more</li>}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-fg-subtle">
                None
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}

/**
 * "The auction clock": a brass 24-hour dial in 3D, with each live or upcoming lot standing at
 * the hour it closes (or opens). `onOpen(id)` opens a lot's details.
 */
export function AuctionClock({ onOpen }) {
  const wants3D = useWants3D();
  const narrow = useNarrow(768);
  const use3D = wants3D && !narrow;
  const clock = useClockData();
  const items = useMemo(() => clock.data?.items ?? [], [clock.data]);
  const lots = useMemo(() => clockLayout(items, serverNow()).lots, [items]);
  const counts = useMemo(
    () => Object.fromEntries(RINGS.map((r) => [r.key, lots.filter((l) => l.ring === r.key).length])),
    [lots]
  );
  const ref = useRef(null);
  const [hover, setHover] = useState(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;

  const { sceneRef, status } = useAdminScene(
    ref,
    () =>
      Promise.all([import('./three/AuctionClockScene'), import('./three/base')]).then(([m, b]) => ({
        Scene: m.AuctionClockScene,
        webglAvailable: b.webglAvailable,
      })),
    { items, now: serverNow, onSelect: (id) => openRef.current(id), onHover: setHover },
    // the canvas's box only exists once the lots have loaded
    { enabled: use3D && clock.status === 'ready' }
  );

  useEffect(() => {
    sceneRef.current?.setItems(items);
  }, [items, sceneRef, status]);

  const flat = !use3D || status === 'unsupported' || status === 'error';
  const width = ref.current?.clientWidth ?? 0;

  let body;
  if (clock.status === 'loading') body = <Skeleton className="h-[480px] rounded-xl xl:h-[540px]" />;
  else if (clock.status === 'error')
    body = (
      <Alert>
        {clock.error?.message || "Couldn't load the auction clock."}{' '}
        <Button variant="ghost" size="sm" onClick={clock.reload}>
          Try again
        </Button>
      </Alert>
    );
  else if (flat) body = <ClockLists lots={lots} onOpen={onOpen} />;
  else
    body = (
      <div className="relative">
        <div
          ref={ref}
          className="h-[480px] overflow-hidden rounded-xl xl:h-[540px]"
          role="img"
          aria-label={`A clock face with ${counts.next} lots closing or opening in the next 24 hours, ${counts.later} later this week and ${counts.past} closed in the last day. Click a lot to open it.`}
        />
        {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-xl bg-hover" />}
        {!items.length && (
          <p className="pointer-events-none absolute inset-x-0 top-6 text-center text-sm text-fg-muted">
            Nothing live or coming up this week
          </p>
        )}
        {hover && !hover.behind && (
          <div
            className="pointer-events-none absolute z-10 w-60 -translate-x-1/2 -translate-y-full rounded-lg border border-line-strong bg-surface-raised/95 p-3 text-xs shadow-frame backdrop-blur"
            style={{ left: Math.min(Math.max(hover.x, 128), Math.max(width - 128, 128)), top: hover.y - 10 }}
          >
            <p className="truncate font-display text-base leading-snug text-fg">{hover.lot.title}</p>
            {hover.lot.artist && <p className="truncate text-fg-subtle">by {hover.lot.artist}</p>}
            <p className="mt-1.5 tabular-nums text-fg">{clockWhen(hover.lot, serverNow())}</p>
            <p className="tabular-nums text-accent">{priceLine(hover.lot)}</p>
            <p className="mt-1 text-fg-subtle">Click for details</p>
          </div>
        )}
      </div>
    );

  return (
    <Panel
      eyebrow="When lots close"
      title="The auction clock"
      action={
        !flat && clock.status === 'ready' ? (
          <p className="text-xs text-fg-subtle">Indian time, midnight at the top · drag to turn · click a lot</p>
        ) : null
      }
    >
      {body}
      {clock.status === 'ready' && !flat && <Legend counts={counts} />}
    </Panel>
  );
}
