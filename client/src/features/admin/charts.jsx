import { useLayoutEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { compactRupees, dayLabel, labelIndices, niceMax } from './adminMath';

/**
 * Hand-drawn SVG charts for the dashboard, in the studio chart's style: one series each, one
 * axis, gold marks, a recessive grid, a hover/focus tooltip, and a table for screen readers.
 */

function useWidth(fallback = 600) {
  const [node, setNode] = useState(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!node) return undefined;
    setWidth(node.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, width || fallback];
}

function Tooltip({ x, width, children }) {
  const right = x > width * 0.6;
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line-strong bg-surface-raised px-3 py-2 text-xs shadow-frame motion-safe:animate-fade-in"
      style={{ left: x, transform: `translateX(${right ? 'calc(-100% - 12px)' : '12px'})` }}
    >
      {children}
    </div>
  );
}

function SrTable({ caption, head, rows }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A day-by-day line with a soft fill under it; the line draws itself in. */
export function AreaChart({ series, field, label, unit = '', format = (n) => n.toLocaleString('en-IN'), height = 200 }) {
  const [ref, W] = useWidth();
  const [active, setActive] = useState(null);
  const PAD = { top: 14, right: 10, bottom: 26, left: 40 };
  const values = series.map((d) => d[field]);
  const max = niceMax(Math.max(1, ...values));
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const x = (i) => PAD.left + (series.length > 1 ? (i / (series.length - 1)) * plotW : plotW / 2);
  const y = (v) => PAD.top + plotH - (v / max) * plotH;
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1).toFixed(1)},${PAD.top + plotH} L${x(0).toFixed(1)},${PAD.top + plotH} Z`;
  const gradientId = `area-${field}`;
  const total = values.reduce((a, b) => a + b, 0);

  const onMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - PAD.left) / plotW) * (series.length - 1));
    setActive(Math.max(0, Math.min(series.length - 1, i)));
  };

  return (
    <div ref={ref} className="relative">
      <svg
        viewBox={`0 0 ${W} ${height}`}
        width={W}
        height={height}
        className="block w-full touch-pan-y"
        role="img"
        aria-label={`${label}: ${format(total)}${unit} in ${series.length} days`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--fg-subtle)">
              {format(t)}
            </text>
          </g>
        ))}
        {labelIndices(series.length, W < 480 ? 4 : 6).map((i) => (
          <text
            key={i}
            x={x(i)}
            y={height - 6}
            textAnchor={i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'}
            fontSize="11"
            fill="var(--fg-subtle)"
          >
            {dayLabel(series[i].date)}
          </text>
        ))}
        <path d={area} fill={`url(#${gradientId})`} className="motion-safe:animate-[fade-in_1.2s_ease-out_both]" />
        <path
          d={line}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength="1"
          className="[stroke-dasharray:1] motion-safe:animate-[draw-line_1.4s_cubic-bezier(0.65,0,0.35,1)_both]"
        />
        {active != null && (
          <g>
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--line-strong)" />
            <circle cx={x(active)} cy={y(values[active])} r="5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
          </g>
        )}
        <rect
          x={PAD.left}
          y={PAD.top}
          width={plotW}
          height={plotH}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setActive(null)}
          tabIndex={0}
          aria-label={`Explore ${label} by day`}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') setActive((i) => Math.min(series.length - 1, (i ?? -1) + 1));
            if (event.key === 'ArrowLeft') setActive((i) => Math.max(0, (i ?? series.length) - 1));
          }}
          onBlur={() => setActive(null)}
          className="outline-none"
        />
      </svg>
      {active != null && (
        <Tooltip x={x(active)} width={W}>
          <p className="text-fg-subtle">{dayLabel(series[active].date, { weekday: true })}</p>
          <p className="font-semibold tabular-nums text-fg">
            {format(values[active])}
            {unit}
          </p>
        </Tooltip>
      )}
      <SrTable caption={label} head={['Day', label]} rows={series.map((d) => [d.date, `${d[field]}${unit}`])} />
    </div>
  );
}

/** Daily values as bars: the Vault's flat twin (reduced motion, phones, no WebGL), and small counts. */
export function DayBars({ series, field = 'sales', format = compactRupees, label = 'Sales by day', detail, height = 260 }) {
  const [ref, W] = useWidth();
  const [active, setActive] = useState(null);
  const PAD = { top: 14, right: 8, bottom: 26, left: 52 };
  const max = niceMax(Math.max(1, ...series.map((d) => d[field])));
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(series.length, 1);
  const barW = Math.max(2, Math.min(18, slot - 2));
  const y = (v) => PAD.top + plotH - (v / max) * plotH;

  return (
    <div ref={ref} className="relative">
      <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} className="block w-full" role="img" aria-label={label}>
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--fg-subtle)">
              {format(t)}
            </text>
          </g>
        ))}
        {labelIndices(series.length, W < 480 ? 4 : 6).map((i) => (
          <text
            key={i}
            x={PAD.left + i * slot + slot / 2}
            y={height - 6}
            // the end dates hang inwards, so a narrow chart never cuts them off
            textAnchor={i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'}
            fontSize="11"
            fill="var(--fg-subtle)"
          >
            {dayLabel(series[i].date)}
          </text>
        ))}
        {series.map((d, i) => {
          const h = d[field] > 0 ? Math.max(2, PAD.top + plotH - y(d[field])) : 0;
          return (
            <g key={d.date}>
              {h > 0 && (
                <rect
                  x={PAD.left + i * slot + (slot - barW) / 2}
                  y={PAD.top + plotH - h}
                  width={barW}
                  height={h}
                  rx={Math.min(4, barW / 2)}
                  fill="var(--accent)"
                  opacity={active != null && active !== i ? 0.45 : 1}
                />
              )}
              <rect
                x={PAD.left + i * slot}
                y={PAD.top}
                width={slot}
                height={plotH}
                fill="transparent"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
              />
            </g>
          );
        })}
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} stroke="var(--line-strong)" />
      </svg>
      {active != null && (
        <Tooltip x={PAD.left + active * slot + slot / 2} width={W}>
          <p className="text-fg-subtle">{dayLabel(series[active].date, { weekday: true })}</p>
          <p className="font-semibold tabular-nums text-fg">{format(series[active][field])}</p>
          {detail && <p className="text-fg-muted">{detail(series[active])}</p>}
        </Tooltip>
      )}
    </div>
  );
}

/** Ranked horizontal bars (sales by medium): the label on the left, the amount on the right. */
export function RankBars({ rows, format = compactRupees, empty = 'No sales in this period yet.' }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-fg-subtle">{empty}</p>;
  const top = Math.max(...rows.map((r) => r.value));
  return (
    <ul className="space-y-3" data-reveal-stagger>
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-fg">{r.label}</span>
            <span className="shrink-0 tabular-nums text-fg-muted">
              {format(r.value)}
              {r.note && <span className="ml-1.5 text-xs text-fg-subtle">{r.note}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-hover">
            <div
              className={cn(
                'h-full origin-left rounded-full bg-accent motion-safe:animate-[grow-x_1s_cubic-bezier(0.22,1,0.36,1)_both]'
              )}
              style={{ width: `${Math.max(3, (r.value / top) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
