import { useEffect, useRef, useState } from 'react';
import { formatPrice } from '@/lib/format';
import { DayBars } from './charts';
import { dayLabel } from './adminMath';
import { useAdminScene, useNarrow, useWants3D } from './hooks';

/**
 * "The Vault": daily sales as gold bars in 3D. Phones, reduced motion and browsers without WebGL
 * get the same numbers as a flat bar chart. Hover a bar for its day.
 */
export function Vault({ series }) {
  const wants3D = useWants3D();
  const narrow = useNarrow(640);
  const enabled = wants3D && !narrow;
  const containerRef = useRef(null);
  const [hover, setHover] = useState(null);
  const { sceneRef, status } = useAdminScene(
    containerRef,
    () =>
      Promise.all([import('./three/VaultScene'), import('./three/base')]).then(([m, b]) => ({
        Scene: m.VaultScene,
        webglAvailable: b.webglAvailable,
      })),
    { series, onHover: setHover, reducedMotion: !wants3D },
    { enabled }
  );

  // a new range: the bars sink and rise again
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sceneRef.current?.setSeries(series);
  }, [series, sceneRef]);

  const flat = !enabled || status === 'unsupported' || status === 'error';
  if (flat) return <DayBars series={series} detail={(d) => `${d.lots} sale${d.lots === 1 ? '' : 's'}`} />;

  const total = series.reduce((sum, d) => sum + d.sales, 0);
  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="h-[300px] overflow-hidden rounded-lg sm:h-[340px]"
        role="img"
        aria-label={`3D chart of sales by day: ${formatPrice(total)} over ${series.length} days. Drag to turn it.`}
      />
      {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-lg bg-hover" />}
      {hover && !hover.behind && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-line-strong bg-surface-raised/95 px-3 py-2 text-xs shadow-frame backdrop-blur"
          style={{ left: hover.x, top: hover.y - 10 }}
        >
          <p className="text-fg-subtle">{dayLabel(hover.day.date, { weekday: true })}</p>
          <p className="font-semibold tabular-nums text-fg">{formatPrice(hover.day.sales)}</p>
          <p className="text-fg-muted">
            {hover.day.lots} sale{hover.day.lots === 1 ? '' : 's'} · {hover.day.bids} bid{hover.day.bids === 1 ? '' : 's'}
          </p>
        </div>
      )}
      <p className="mt-2 text-xs text-fg-subtle">Drag to turn the vault. Hover a bar for that day.</p>
    </div>
  );
}
