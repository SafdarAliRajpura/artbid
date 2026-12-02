import { useEffect, useRef, useState } from 'react';
import { AuctionStatusBadge, Badge, Button } from '@/components/ui';
import { formatDateTime, formatPrice } from '@/lib/format';
import { compactRupees } from './adminMath';
import { useAdminScene, useNarrow, useWants3D } from './hooks';
import { usePanel } from './panels';

const loader = (load, name) => () =>
  Promise.all([load(), import('./three/base')]).then(([m, b]) => ({ Scene: m[name], webglAvailable: b.webglAvailable }));
const loadTimeline = loader(() => import('./three/TimelineScene'), 'TimelineScene');
const loadFlow = loader(() => import('./three/MoneyFlowScene'), 'MoneyFlowScene');
const loadEngine = loader(() => import('./three/EngineRoomScene'), 'EngineRoomScene');

function Tip({ hover, children, width = 'w-60' }) {
  if (!hover || hover.behind) return null;
  return (
    <div
      className={`pointer-events-none absolute z-10 ${width} -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-lg border border-line-strong bg-surface-raised/95 p-3 text-xs shadow-frame backdrop-blur`}
      style={{ left: hover.x, top: hover.y }}
    >
      {children}
    </div>
  );
}

/** Whether the 3D version of a page view can show (desktop-ish screen, motion allowed). */
export function useCan3D(minWidth = 768) {
  return useWants3D() && !useNarrow(minWidth);
}

/* ---------- auction timeline helix ---------- */

export function TimelineHelix({ data, filter }) {
  const { open } = usePanel();
  const ref = useRef(null);
  const [hover, setHover] = useState(null);
  const { sceneRef, status } = useAdminScene(ref, loadTimeline, {
    data,
    filter,
    onHover: setHover,
    onSelect: (kind, id) => open(kind, id),
  });
  useEffect(() => sceneRef.current?.setFilter(filter), [filter, sceneRef, status]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sceneRef.current?.setData(data);
  }, [data, sceneRef]);

  return (
    <div className="relative">
      <div
        ref={ref}
        className="h-[520px] overflow-hidden rounded-xl"
        role="img"
        aria-label={`Timeline spiral of ${data.items.length} auctions, one turn per week. Scroll to move through time, drag to turn, click a lot to open it.`}
      />
      {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-xl bg-hover" />}
      <div className="absolute right-3 top-3">
        <Button size="sm" variant="secondary" onClick={() => sceneRef.current?.goToNow()}>
          Back to now
        </Button>
      </div>
      <Tip hover={hover}>
        {hover && (
          <>
            <p className="text-sm text-fg">{hover.item.title}</p>
            <p className="text-fg-muted">{hover.item.artist}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <AuctionStatusBadge status={hover.item.status} />
              {hover.item.overdue && <Badge tone="danger">Overdue</Badge>}
              <span className="tabular-nums text-fg">{formatPrice(hover.item.price)}</span>
            </div>
            <p className="mt-1 text-fg-subtle">
              {hover.item.status === 'scheduled'
                ? `Opens ${formatDateTime(hover.item.startTime)}`
                : `Ends ${formatDateTime(hover.item.endTime)}`}
            </p>
          </>
        )}
      </Tip>
      <p className="mt-2 text-xs text-fg-subtle">
        One turn per week. Ended lots below the gold ring, upcoming above. Scroll to travel through time.
      </p>
    </div>
  );
}

/* ---------- money flow ---------- */

function FlatFlow({ data }) {
  const col = (title, nodes, label) => (
    <div className="min-w-0">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle">{title}</h3>
      <ul className="space-y-2">
        {nodes.slice(0, 6).map((n) => (
          <li key={n.id}>
            <div className="flex justify-between gap-2 text-sm">
              <span className="truncate text-fg">{label(n)}</span>
              <span className="shrink-0 tabular-nums text-fg-muted">{compactRupees(n.total)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-hover">
              <div className="h-full rounded-full bg-accent" style={{ width: `${(n.total / (nodes[0]?.total || 1)) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className="grid gap-6 sm:grid-cols-3">
      {col('Collectors paid', data.collectors, (n) => n.name)}
      {col('For artworks', data.artworks, (n) => n.title)}
      {col('Artists received', data.artists, (n) => n.name)}
    </div>
  );
}

export function MoneyFlow({ data }) {
  const can3D = useCan3D(768);
  const ref = useRef(null);
  const [hover, setHover] = useState(null);
  const { sceneRef, status } = useAdminScene(
    ref,
    loadFlow,
    { data, onHover: setHover },
    { enabled: can3D && data.flows.length > 0 }
  );
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sceneRef.current?.setData(data);
  }, [data, sceneRef]);

  if (!data.flows.length) return <p className="py-10 text-center text-sm text-fg-subtle">No paid sales in this period yet.</p>;
  if (!can3D || status === 'unsupported' || status === 'error') return <FlatFlow data={data} />;
  const kindLabel = { collector: 'Collector', artwork: 'Artwork', artist: 'Artist' };
  return (
    <div className="relative">
      <div
        ref={ref}
        className="h-[420px] overflow-hidden rounded-xl"
        role="img"
        aria-label={`Money flow: ${formatPrice(data.totals.paid)} paid by ${data.collectors.length} collectors for ${data.artworks.length} artworks to ${data.artists.length} artists; ${formatPrice(data.totals.refunded)} refunded.`}
      />
      {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-xl bg-hover" />}
      <Tip hover={hover} width="w-52">
        {hover && (
          <>
            <p className="text-fg-subtle">{kindLabel[hover.kind]}</p>
            <p className="text-sm text-fg">{hover.node.name ?? hover.node.title}</p>
            <p className="tabular-nums text-fg">{formatPrice(hover.node.total)}</p>
          </>
        )}
      </Tip>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-fg-subtle">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-accent" /> Paid, flowing to the artist
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-danger" /> Refunded, flowing back
        </span>
        <span>Hover a bar to follow its money.</span>
      </div>
    </div>
  );
}

/* ---------- engine room ---------- */

export function EngineRoom({ health }) {
  const can3D = useCan3D(640);
  const ref = useRef(null);
  const { sceneRef, status } = useAdminScene(ref, loadEngine, { health }, { enabled: can3D });
  useEffect(() => sceneRef.current?.setHealth(health), [health, sceneRef, status]);
  if (!can3D || status === 'unsupported' || status === 'error') return null;
  return (
    <div className="relative">
      <div ref={ref} className="h-[340px] overflow-hidden rounded-xl" aria-hidden="true" />
      {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-xl bg-hover" />}
      <p className="mt-2 text-xs text-fg-subtle">
        The gears turn faster when the server is busy ({health.api.loadMs ?? 0} ms delay). Green pipes flow; amber needs
        attention; red is down.
      </p>
    </div>
  );
}
