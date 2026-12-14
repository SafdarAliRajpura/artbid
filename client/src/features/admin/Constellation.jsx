import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui';
import { formatPrice } from '@/lib/format';
import { useAdminScene, useNarrow, useWants3D } from './hooks';
import { usePanel } from './panels';

const loadScene = () =>
  Promise.all([import('./three/ConstellationScene'), import('./three/base')]).then(([m, b]) => ({
    Scene: m.ConstellationScene,
    webglAvailable: b.webglAvailable,
  }));

const FLAG_TEXT = { 'one-artist': "Only bids on one artist's lots", 'new-and-busy': 'New account bidding heavily' };

/** Collectors who keep meeting on the same lots, and the patterns worth a look (the flat version). */
export function rivalries({ collectors, links }) {
  const byLot = new Map();
  for (const l of links) byLot.set(l.lot, [...(byLot.get(l.lot) ?? []), l.collector]);
  const pairs = new Map();
  for (const ids of byLot.values()) {
    for (let i = 0; i < ids.length; i += 1)
      for (let j = i + 1; j < ids.length; j += 1) {
        const key = [ids[i], ids[j]].sort().join('|');
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
  }
  const name = new Map(collectors.map((c) => [c.id, c.name]));
  return [...pairs.entries()]
    .map(([key, lots]) => {
      const [a, b] = key.split('|');
      return { a, b, aName: name.get(a), bName: name.get(b), lots };
    })
    .sort((x, y) => y.lots - x.lots);
}

function RivalryList({ data }) {
  const { open } = usePanel();
  const list = useMemo(() => rivalries(data).slice(0, 10), [data]);
  const flagged = data.collectors.filter((c) => c.flags.length);
  return (
    <div className="grid gap-6 *:min-w-0 md:grid-cols-2">
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle">Rivalries</h3>
        {list.length ? (
          <ol className="space-y-2">
            {list.map((r) => (
              <li
                key={`${r.a}${r.b}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate">
                  <button type="button" className="text-fg hover:text-accent" onClick={() => open('user', r.a)}>
                    {r.aName}
                  </button>
                  <span className="text-fg-subtle"> vs </span>
                  <button type="button" className="text-fg hover:text-accent" onClick={() => open('user', r.b)}>
                    {r.bName}
                  </button>
                </span>
                <span className="shrink-0 text-xs text-fg-muted">
                  {r.lots} lot{r.lots === 1 ? '' : 's'}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-fg-subtle">No two collectors met on the same lot in this period.</p>
        )}
      </div>
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle">Worth a look</h3>
        {flagged.length ? (
          <ul className="space-y-2">
            {flagged.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => open('user', c.id)}
                  className="w-full rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-left text-sm"
                >
                  <span className="text-fg">{c.name}</span>
                  <span className="block text-xs text-danger">{c.flags.map((f) => FLAG_TEXT[f]).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-subtle">Nothing unusual in this period.</p>
        )}
      </div>
    </div>
  );
}

/** The bid constellation in 3D; `ref.shoot(collectorId, auctionId)` for a live bid. */
export const Constellation = forwardRef(function Constellation({ data, onUnknown }, ref) {
  const wants3D = useWants3D();
  const narrow = useNarrow(768);
  const { open } = usePanel();
  const container = useRef(null);
  const [hover, setHover] = useState(null);
  const { sceneRef, status } = useAdminScene(
    container,
    loadScene,
    { data, onHover: setHover, onSelect: (kind, id) => open(kind, id), reducedMotion: !wants3D },
    { enabled: wants3D && !narrow && data.collectors.length > 0 }
  );
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sceneRef.current?.setData(data);
  }, [data, sceneRef]);
  useImperativeHandle(ref, () => ({ shoot: (c, a) => sceneRef.current?.shoot(c, a) || onUnknown?.() }), [sceneRef, onUnknown]);

  if (!data.collectors.length)
    return <p className="grid h-60 place-items-center text-sm text-fg-subtle">No bids in this period yet.</p>;
  const flat = !wants3D || narrow || status === 'unsupported' || status === 'error';
  if (flat) return <RivalryList data={data} />;

  const flaggedCount = data.collectors.filter((c) => c.flags.length).length;
  return (
    <div className="relative">
      <div
        ref={container}
        className="h-[460px] overflow-hidden rounded-xl sm:h-[520px]"
        role="img"
        aria-label={`Constellation of ${data.collectors.length} collectors and ${data.lots.length} lots. Drag to turn, scroll to zoom, click to open; rivalries and flags are listed below.`}
      />
      {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-xl bg-hover" />}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap gap-2 text-xs">
        <Badge tone="accent">
          {data.collectors.length} collectors · {data.lots.length} lots
        </Badge>
        {flaggedCount > 0 && (
          <Badge tone="danger" dot>
            {flaggedCount} worth a look
          </Badge>
        )}
      </div>
      {hover && !hover.behind && (
        <div
          className="pointer-events-none absolute z-10 w-60 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-lg border border-line-strong bg-surface-raised/95 p-3 text-xs shadow-frame backdrop-blur"
          style={{ left: hover.x, top: hover.y }}
        >
          {hover.kind === 'user' ? (
            <>
              <p className="text-sm text-fg">{hover.data.name}</p>
              <p className="text-fg-muted">
                {hover.data.bids} bid{hover.data.bids === 1 ? '' : 's'} on {hover.data.lots} lot{hover.data.lots === 1 ? '' : 's'}
              </p>
              {hover.data.flags.map((f) => (
                <p key={f} className="mt-1 text-danger">
                  {FLAG_TEXT[f]}
                </p>
              ))}
            </>
          ) : (
            <>
              <p className="text-sm text-fg">{hover.data.title}</p>
              <p className="text-fg-muted">
                {hover.data.artist} · {formatPrice(hover.data.price)} · {hover.data.bids} bids
              </p>
            </>
          )}
          <p className="mt-1 text-fg-subtle">Click to open</p>
        </div>
      )}
      <p className="mt-2 text-xs text-fg-subtle">
        Drag to turn, scroll to zoom. Stars are collectors; frames are lots. Red rings mark patterns worth a look.
      </p>
      {/* the keyboard and screen-reader route to the same people */}
      <details className="group mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-fg-muted hover:text-fg">
          <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
          Rivalries and patterns as a list
        </summary>
        <div className="mt-3">
          <RivalryList data={data} />
        </div>
      </details>
    </div>
  );
});
