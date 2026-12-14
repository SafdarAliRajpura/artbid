import { useLayoutEffect, useState } from 'react';
import { formatDateTime, formatPrice } from '@/lib/format';
import { niceMax } from './insights';

const FALLBACK_W = 600;
const H = 240;
const PAD = { top: 16, right: 8, bottom: 28, left: 56 };
const GAP = 2; // surface gap between adjacent bars
const RADIUS = 4; // rounded data-end, anchored square to the baseline
const BAR_COLOR = '#a8843a'; // gold-600: passes the palette checks on both theme surfaces

/** Bar with only its top (data-end) corners rounded. */
function barPath(x, y, width, height) {
  const r = Math.min(RADIUS, width / 2, height);
  return `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
}

const compact = (n) => (n >= 1000 ? `₹${Math.round(n / 1000)}k` : `₹${n}`);

/**
 * Final prices of the artist's most recent sales. A single series, so the section title names
 * it and there is no legend; hover or focus a bar for its details; a table carries the same
 * data for screen readers.
 */
/** Track the element's width so the SVG is drawn 1:1 (labels stay 11px on any screen). */
function useWidth() {
  const [node, setNode] = useState(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!node) return undefined;
    setWidth(node.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, width];
}

export function SalesChart({ sales }) {
  const [active, setActive] = useState(null);
  const [wrapRef, measured] = useWidth();
  const W = measured || FALLBACK_W;

  if (!sales.length) {
    return (
      <div
        ref={wrapRef}
        className="grid h-[240px] place-items-center rounded-xl border border-dashed border-line-strong text-sm text-fg-muted"
      >
        Your first sale will appear here.
      </div>
    );
  }

  const max = niceMax(Math.max(...sales.map((s) => s.price)));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(sales.length, 8); // keep bars thin even with few sales
  const barW = Math.min(44, slot - GAP);
  const y = (value) => PAD.top + plotH - (value / max) * plotH;
  const ticks = [0, max / 2, max];
  const current = active !== null ? sales[active] : null;

  return (
    <div ref={wrapRef} className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="block w-full"
        role="group"
        aria-label={`Bar chart of your last ${sales.length} sales`}
      >
        {/* recessive grid + y axis labels */}
        {ticks.map((t) => (
          <g key={t} aria-hidden="true">
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--fg-subtle)">
              {compact(t)}
            </text>
          </g>
        ))}

        {sales.map((sale, i) => {
          const x = PAD.left + i * slot + (slot - barW) / 2;
          const top = y(sale.price);
          const dimmed = active !== null && active !== i;
          return (
            <g key={sale.id}>
              <path
                aria-hidden="true"
                d={barPath(x, top, barW, PAD.top + plotH - top)}
                fill={BAR_COLOR}
                opacity={dimmed ? 0.45 : 1}
                style={{ transition: 'opacity 150ms' }}
              />
              {/* hit target: the whole column, bigger than the bar */}
              <rect
                x={PAD.left + i * slot}
                y={PAD.top}
                width={slot}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                role="img"
                aria-label={`${sale.title}: sold for ${formatPrice(sale.price)} on ${formatDateTime(sale.date)}`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="cursor-default outline-none"
              />
            </g>
          );
        })}
        <line
          aria-hidden="true"
          x1={PAD.left}
          x2={W - PAD.right}
          y1={PAD.top + plotH}
          y2={PAD.top + plotH}
          stroke="var(--line-strong)"
          strokeWidth="1"
        />
      </svg>

      {current && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 rounded-lg border border-line-strong bg-surface-raised px-3 py-2 text-xs shadow-frame"
          style={{
            left: `${((PAD.left + active * slot + slot / 2) / W) * 100}%`,
            transform: `translateX(${active > sales.length / 2 ? '-100%' : '0'})`,
          }}
        >
          <p className="font-medium text-fg">{current.title}</p>
          <p className="tabular-nums text-fg-muted">
            Sold for <span className="font-semibold text-fg">{formatPrice(current.price)}</span>
          </p>
          <p className="text-fg-subtle">{formatDateTime(current.date)}</p>
        </div>
      )}

      {/* a table ignores sr-only's 1px box, so the wrapper is what hides it */}
      <div className="sr-only">
        <table>
          <caption>Recent sales</caption>
          <thead>
            <tr>
              <th scope="col">Artwork</th>
              <th scope="col">Final price</th>
              <th scope="col">Closed</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((sale) => (
              <tr key={sale.id}>
                <td>{sale.title}</td>
                <td>{formatPrice(sale.price)}</td>
                <td>{formatDateTime(sale.date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
