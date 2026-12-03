import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { Avatar } from '@/components/ui';
import { cn } from '@/lib/cn';
import { DAY_NAMES, DAY_SHORT, compactRupees, hourRange } from './adminMath';
import { useAdminScene, useNarrow, useWants3D } from './hooks';

const loadBidLights = () =>
  Promise.all([import('./three/BidLightsScene'), import('./three/base')]).then(([m, b]) => ({
    Scene: m.BidLightsScene,
    webglAvailable: b.webglAvailable,
  }));
const loadPodium = () =>
  Promise.all([import('./three/PodiumScene'), import('./three/base')]).then(([m, b]) => ({
    Scene: m.PodiumScene,
    webglAvailable: b.webglAvailable,
  }));

/* ---------- when people bid: a week of lights ---------- */

/** The flat version: a 7×24 grid, darker to brighter gold. */
function Heatmap({ heatmap }) {
  const [hover, setHover] = useState(null);
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[560px]">
        <div className="grid grid-cols-[2.5rem_repeat(24,1fr)] gap-[3px]">
          {heatmap.grid.map((hours, day) => (
            <div key={day} className="contents">
              <span className="self-center text-[0.6875rem] text-fg-subtle">{DAY_SHORT[day]}</span>
              {hours.map((count, hour) => (
                <span
                  key={hour}
                  onPointerEnter={() => setHover({ day, hour, count })}
                  onPointerLeave={() => setHover(null)}
                  className="aspect-square rounded-[3px]"
                  style={{
                    background: count
                      ? `color-mix(in oklab, var(--accent) ${Math.round(15 + (count / heatmap.max) * 85)}%, var(--surface))`
                      : 'var(--hover)',
                  }}
                  title={`${DAY_NAMES[day]} ${hourRange(hour)}: ${count} bid${count === 1 ? '' : 's'}`}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-[2.5rem_repeat(4,1fr)] text-[0.6875rem] text-fg-subtle">
          <span />
          <span>12 am</span>
          <span>6 am</span>
          <span>12 pm</span>
          <span>6 pm</span>
        </div>
      </div>
      <p className="mt-2 h-4 text-xs text-fg-muted" aria-live="polite">
        {hover ? `${DAY_NAMES[hover.day]}s, ${hourRange(hover.hour)}: ${hover.count} bid${hover.count === 1 ? '' : 's'}` : ''}
      </p>
    </div>
  );
}

/**
 * "When people bid" in 3D: a week of lights, days down the side and hours along the front, bigger
 * and brighter for more bids. `ref.bump(day, hour)` sparks that light when a bid arrives.
 */
export const BidLights = forwardRef(function BidLights({ heatmap }, ref) {
  const wants3D = useWants3D();
  const narrow = useNarrow(640);
  const container = useRef(null);
  const [hover, setHover] = useState(null);
  const { sceneRef, status } = useAdminScene(
    container,
    loadBidLights,
    { heatmap, onHover: setHover, reducedMotion: !wants3D },
    { enabled: wants3D && !narrow }
  );

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sceneRef.current?.setData(heatmap);
  }, [heatmap, sceneRef]);
  useImperativeHandle(ref, () => ({ bump: (day, hour) => sceneRef.current?.bump(day, hour) }), [sceneRef]);

  const flat = !wants3D || narrow || status === 'unsupported' || status === 'error';
  const busiest = heatmap.busiest;

  return (
    <div>
      {busiest && (
        <p className="mb-3 text-sm text-fg-muted">
          Busiest:{' '}
          <span className="text-fg">
            {DAY_NAMES[busiest.day]}s, {hourRange(busiest.hour)}
          </span>{' '}
          ({busiest.count} bids). Artists ending auctions around then get the most attention.
        </p>
      )}
      {flat ? (
        <Heatmap heatmap={heatmap} />
      ) : (
        <div className="relative">
          <div
            ref={container}
            className="h-[300px] overflow-hidden rounded-lg sm:h-[340px]"
            role="img"
            aria-label={`Bids by weekday and hour, one light per hour: days down the side, hours along the front, bigger and brighter for more bids; ${heatmap.total} bids. Drag to turn it.`}
          />
          {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-lg bg-hover" />}
          {hover && !hover.behind && (
            <div
              role="status"
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line-strong bg-surface-raised/95 px-3 py-2 text-xs shadow-frame backdrop-blur"
              style={{
                left: Math.min(Math.max(hover.x, 90), (container.current?.clientWidth ?? hover.x + 90) - 90),
                top: hover.y - 8,
              }}
            >
              <p className="text-fg-subtle">
                {DAY_NAMES[hover.day]}s, {hourRange(hover.hour)}
              </p>
              <p className="font-semibold tabular-nums text-fg">
                {hover.count} bid{hover.count === 1 ? '' : 's'}
              </p>
            </div>
          )}
          <p className="mt-2 text-xs text-fg-subtle">
            One light per hour of the week: bigger and brighter means more bids. Hover a light for its numbers.
          </p>
        </div>
      )}
    </div>
  );
});

/* ---------- top artists podium ---------- */

const MEDAL = ['text-[#d4af37]', 'text-[#c0c4cc]', 'text-[#b87333]'];

function RankList({ artists, from = 0 }) {
  return (
    <ol className="space-y-3">
      {artists.map((a, i) => (
        <li key={a.slug || i} className="flex items-center gap-3">
          <span className={cn('w-5 text-right font-display text-lg', MEDAL[from + i] ?? 'text-fg-subtle')}>{from + i + 1}</span>
          <Avatar name={a.name} src={a.avatarUrl} />
          <Link to={paths.artist(a.slug)} className="min-w-0 flex-1 truncate text-sm text-fg hover:text-accent">
            {a.name}
          </Link>
          <span className="text-right text-sm tabular-nums text-fg">
            {compactRupees(a.total)}
            <span className="block text-xs text-fg-subtle">
              {a.count} sale{a.count === 1 ? '' : 's'}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The top three on a 3D podium, the rest as a short list; the full list for screen readers. */
export function Podium({ artists }) {
  const wants3D = useWants3D();
  const container = useRef(null);
  const top = artists.slice(0, 3);
  const { sceneRef, status } = useAdminScene(
    container,
    loadPodium,
    { artists: top, reducedMotion: !wants3D },
    { enabled: wants3D && top.length > 0 }
  );
  const key = top.map((a) => `${a.slug}:${a.total}`).join('|');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sceneRef.current?.setArtists(top);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!artists.length) return <p className="py-6 text-center text-sm text-fg-subtle">No paid sales in this period yet.</p>;
  const flat = !wants3D || status === 'unsupported' || status === 'error';
  if (flat) return <RankList artists={artists} />;
  return (
    <div>
      <div className="relative">
        <div ref={container} className="h-64 overflow-hidden rounded-lg" aria-hidden="true" />
        {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-lg bg-hover" />}
      </div>
      {artists.length > 3 && (
        <div className="mt-3">
          <RankList artists={artists.slice(3)} from={3} />
        </div>
      )}
      <div className="sr-only">
        <RankList artists={artists} />
      </div>
    </div>
  );
}
