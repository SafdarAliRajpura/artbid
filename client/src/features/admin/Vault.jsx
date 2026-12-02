import { useEffect, useMemo, useRef, useState } from 'react';
import { formatPrice } from '@/lib/format';
import { Button } from '@/components/ui';
import { DayBars } from './charts';
import { dayLabel } from './adminMath';
import { useAdminScene, useNarrow, useWants3D } from './hooks';
import { Icon } from './icons';

const salesNote = (d) => `${d.lots} sale${d.lots === 1 ? '' : 's'}`;

function PlayIcon({ playing }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
      {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13l11-6.5z" />}
    </svg>
  );
}

/** The flat Vault's replay: the chart fills in one day at a time (reduced motion, phones, no WebGL). */
function FlatVault({ series }) {
  const [upTo, setUpTo] = useState(null);
  useEffect(() => {
    if (upTo == null || upTo >= series.length - 1) return undefined;
    const timer = setTimeout(() => setUpTo((i) => i + 1), Math.max(60, 4000 / series.length));
    return () => clearTimeout(timer);
  }, [upTo, series.length]);
  const total = series.slice(0, (upTo ?? series.length - 1) + 1).reduce((sum, d) => sum + d.sales, 0);
  return (
    <div>
      <div className="mb-2 flex items-center gap-3">
        <Button size="sm" variant="secondary" onClick={() => setUpTo(upTo == null || upTo >= series.length - 1 ? 0 : null)}>
          <PlayIcon playing={false} /> {upTo == null ? 'Replay' : upTo >= series.length - 1 ? 'Replay again' : 'Show all'}
        </Button>
        {upTo != null && (
          <p className="text-sm tabular-nums text-fg-muted" aria-live="polite">
            {dayLabel(series[upTo].date)} · {formatPrice(total)} so far
          </p>
        )}
      </div>
      <DayBars series={upTo == null ? series : series.map((d, i) => (i <= upTo ? d : { ...d, sales: 0 }))} detail={salesNote} />
    </div>
  );
}

/**
 * "The Brushstroke": daily sales painted as one stroke of gold across a linen canvas, with a
 * time-lapse in which a brush paints the period day by day. Phones, reduced motion and browsers
 * without WebGL get the flat chart (with its own replay).
 */
export function Vault({ series }) {
  const wants3D = useWants3D();
  const narrow = useNarrow(640);
  const enabled = wants3D && !narrow;
  const containerRef = useRef(null);
  const [hover, setHover] = useState(null);
  const [mode, setMode] = useState('off'); // off | playing | paused | done

  // the replay's numbers change every frame: written straight to these nodes, not through state
  const dateRef = useRef(null);
  const totalRef = useRef(null);
  const scrubRef = useRef(null);
  const running = useMemo(() => series.reduce((acc, d) => [...acc, (acc.at(-1) ?? 0) + d.sales], []), [series]);

  const onTimelapse = (info) => {
    if (!info) {
      setMode('off');
      return;
    }
    setMode(info.done ? 'done' : info.playing ? 'playing' : 'paused');
    const day = series[info.index];
    if (dateRef.current && day) dateRef.current.textContent = dayLabel(day.date, { weekday: true });
    if (totalRef.current) totalRef.current.textContent = formatPrice(running[info.index] ?? 0);
    if (scrubRef.current && document.activeElement !== scrubRef.current)
      scrubRef.current.value = String(Math.round(info.progress * 1000));
  };
  const timelapseRef = useRef(onTimelapse);
  timelapseRef.current = onTimelapse;

  const { sceneRef, status } = useAdminScene(
    containerRef,
    () =>
      Promise.all([import('./three/BrushstrokeScene'), import('./three/base')]).then(([m, b]) => ({
        Scene: m.BrushstrokeScene,
        webglAvailable: b.webglAvailable,
      })),
    { series, onHover: setHover, onTimelapse: (info) => timelapseRef.current(info), reducedMotion: !wants3D },
    { enabled }
  );

  // a new range: the stroke is painted again
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sceneRef.current?.setSeries(series);
  }, [series, sceneRef]);

  const flat = !enabled || status === 'unsupported' || status === 'error';
  if (flat) return <FlatVault series={series} />;

  const total = series.reduce((sum, d) => sum + d.sales, 0);
  const scene = sceneRef.current;
  const replaying = mode !== 'off';

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="h-[300px] overflow-hidden rounded-lg sm:h-[340px]"
        role="img"
        aria-label={`Sales by day, painted as a gold brushstroke: ${formatPrice(total)} over ${series.length} days. Drag to turn the canvas.`}
      />
      {status === 'loading' && <div className="absolute inset-0 animate-pulse rounded-lg bg-hover" />}

      {/* replay controls and the running date + total */}
      {status === 'ready' && (
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-2">
            <Button
              size="sm"
              variant={replaying ? 'secondary' : 'primary'}
              onClick={() =>
                mode === 'playing' ? scene?.pauseTimelapse() : mode === 'off' ? scene?.startTimelapse() : scene?.resumeTimelapse()
              }
              aria-label={mode === 'playing' ? 'Pause the time-lapse' : 'Play the time-lapse'}
            >
              <PlayIcon playing={mode === 'playing'} />
              {mode === 'off' ? 'Time-lapse' : mode === 'playing' ? 'Pause' : mode === 'done' ? 'Replay' : 'Play'}
            </Button>
            {replaying && (
              <Button size="sm" variant="ghost" onClick={() => scene?.stopTimelapse()} aria-label="Close the time-lapse">
                <Icon name="close" className="size-4" />
              </Button>
            )}
          </div>
          <div
            className={`text-right transition-opacity duration-300 ${replaying ? 'opacity-100' : 'opacity-0'}`}
            aria-live="off"
          >
            <p ref={dateRef} className="font-display text-2xl text-fg drop-shadow" />
            <p ref={totalRef} className="font-display text-3xl tabular-nums text-accent drop-shadow" />
          </div>
        </div>
      )}
      {replaying && (
        <input
          ref={scrubRef}
          type="range"
          min="0"
          max="1000"
          defaultValue="0"
          aria-label="Scrub through the time-lapse"
          onInput={(event) => scene?.seekTimelapse(Number(event.currentTarget.value) / 1000)}
          className="absolute inset-x-4 bottom-3 accent-[var(--accent)]"
        />
      )}

      {hover && !hover.behind && !replaying && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line-strong bg-surface-raised/95 px-3 py-2 text-xs shadow-frame backdrop-blur"
          style={{
            // kept inside the canvas near its edges
            left: Math.min(Math.max(hover.x, 80), (containerRef.current?.clientWidth ?? hover.x + 80) - 80),
            top: hover.y - 10,
          }}
        >
          <p className="text-fg-subtle">{dayLabel(hover.day.date, { weekday: true })}</p>
          <p className="font-semibold tabular-nums text-fg">{formatPrice(hover.day.sales)}</p>
          <p className="text-fg-muted">
            {salesNote(hover.day)} · {hover.day.bids} bid{hover.day.bids === 1 ? '' : 's'}
          </p>
        </div>
      )}
      <p className="mt-2 text-xs text-fg-subtle">
        {replaying
          ? 'The brush paints the period day by day. Drag the slider to scrub.'
          : 'Move across the canvas to light the paint and read a day. Drag to turn it, or play the time-lapse.'}
      </p>
    </div>
  );
}
