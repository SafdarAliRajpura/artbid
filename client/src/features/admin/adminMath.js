/** Pure helpers for the admin dashboard (numbers, layouts for the 3D scenes, live updates). */

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (from, to, t) => from + (to - from) * t;

/** Change against the previous period: { pct, direction } or null when there's nothing to compare. */
export function delta(value, previous) {
  if (value == null || previous == null) return null;
  if (previous === 0) return value === 0 ? { pct: 0, direction: 'flat' } : { pct: null, direction: 'up' };
  const pct = Math.round(((value - previous) / previous) * 100);
  return { pct, direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
}

/** ₹950, ₹12.5k, ₹3.4L, ₹1.2Cr — short Indian-style amounts for tight spaces (axes, 3D labels). */
export function compactRupees(value) {
  const n = Number(value) || 0;
  const trim = (x) => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString();
  if (n >= 1e7) return `₹${trim(n / 1e7)}Cr`;
  if (n >= 1e5) return `₹${trim(n / 1e5)}L`;
  if (n >= 1e3) return `₹${trim(n / 1e3)}k`;
  return `₹${Math.round(n)}`;
}

/** "2 Dec" for a "2026-12-02" day key (no time zone shifts: the key is already a calendar day). */
export function dayLabel(key, { weekday = false } = {}) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(weekday && { weekday: 'short' }),
    timeZone: 'UTC',
  }).format(date);
}

/** A "nice" axis maximum just above the largest value (1, 2, 2.5, 5 × 10^n). */
export function niceMax(value) {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= value);
  return step * power;
}

/**
 * Vault bars: one per day, laid out along x and centred, heights 0–maxHeight scaled to the
 * best day. Days with no sales keep a thin plinth so the calendar still reads.
 */
export function vaultBars(series, { spacing = 0.62, maxHeight = 3.2, minHeight = 0.04 } = {}) {
  const top = Math.max(0, ...series.map((d) => d.sales));
  const offset = ((series.length - 1) * spacing) / 2;
  return series.map((day, i) => ({
    ...day,
    x: i * spacing - offset,
    height: top > 0 && day.sales > 0 ? Math.max(minHeight * 4, (day.sales / top) * maxHeight) : minHeight,
    share: top > 0 ? day.sales / top : 0,
  }));
}

/**
 * Live floor: plinths on a gentle arc facing the viewer, in rows of up to `perRow`, so 1 lot
 * sits centre stage and 12 still fit. Returns { x, z, rotationY } for each.
 */
export function floorLayout(count, { perRow = 5, spacing = 2.3, rowDepth = 2.6, arc = 0.14 } = {}) {
  const out = [];
  const rows = Math.ceil(count / perRow);
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    const col = i - row * perRow;
    const centred = col - (inRow - 1) / 2;
    out.push({
      x: centred * spacing,
      z: -row * rowDepth - Math.abs(centred) * spacing * arc,
      rotationY: -centred * arc * 0.9,
    });
  }
  return out;
}

/** 0 (plenty of time) … 1 (closing now): how warm a lot glows on the Live floor. */
export function heat(endTime, now = Date.now(), horizonMs = 6 * 3600_000) {
  const left = new Date(endTime).getTime() - now;
  if (!(left > 0)) return 1;
  return clamp(1 - left / horizonMs, 0, 1);
}

/** Newest first, no duplicates (same type + title + time), at most `max`. */
export function mergeActivity(list, item, max = 40) {
  const key = (x) => `${x.type}|${x.title}|${x.at}`;
  if (list.some((x) => key(x) === key(item))) return list;
  return [item, ...list].slice(0, max);
}

/** Applies a live `admin:auction` update to the floor's lots; ended/cancelled lots leave after a moment (caller's job). */
export function applyAuctionUpdate(lots, update) {
  return lots.map((lot) =>
    lot.auctionId === update.auctionId
      ? {
          ...lot,
          status: update.status ?? lot.status,
          currentPrice: update.currentPrice ?? lot.currentPrice,
          bidCount: update.bidCount ?? lot.bidCount,
          endTime: update.endTime ?? lot.endTime,
        }
      : lot
  );
}

/** Indices into `series` for at most `count` evenly spaced axis labels (always the first and last). */
export function labelIndices(length, count = 6) {
  if (length <= count) return Array.from({ length }, (_, i) => i);
  const step = (length - 1) / (count - 1);
  return [...new Set(Array.from({ length: count }, (_, i) => Math.round(i * step)))];
}
