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
 * The Brushstroke: one point per day across the canvas, from `left` to `right`, rising from
 * `base` by up to `rise` for the best day. `share` (0–1) also sets how thick the paint is there.
 */
export function strokeLayout(series, { left = -6, right = 6, base = -2, rise = 4 } = {}) {
  const top = Math.max(0, ...series.map((d) => d.sales));
  const step = series.length > 1 ? (right - left) / (series.length - 1) : 0;
  return series.map((day, i) => {
    const share = top > 0 ? day.sales / top : 0;
    return { ...day, x: series.length > 1 ? left + i * step : (left + right) / 2, y: base + share * rise, share };
  });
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

/* ---------- 3D layouts (pure, tested) ---------- */

const IST = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAY_SHORT = WEEKDAYS;

/** Weekday (0 = Monday) and hour of a moment, in Indian time: the bid landscape's cell. */
export function istDayHour(date = new Date()) {
  const parts = IST.formatToParts(new Date(date));
  return {
    day: WEEKDAYS.indexOf(parts.find((p) => p.type === 'weekday').value),
    hour: Number(parts.find((p) => p.type === 'hour').value),
  };
}

const clock = (h) => {
  const x = ((h % 24) + 24) % 24;
  return { n: x % 12 || 12, half: x < 12 ? 'am' : 'pm' };
};

/** "8–9 pm", "11 am–12 pm" for the hour starting at `hour`. */
export function hourRange(hour) {
  const a = clock(hour);
  const b = clock(hour + 1);
  return a.half === b.half ? `${a.n}–${b.n} ${b.half}` : `${a.n} ${a.half}–${b.n} ${b.half}`;
}

/**
 * The rose window's layout: 24 hours round the circle like a clock (clockwise, midnight at the
 * top, where a stone mullion leaves a `gap` in radians), 7 rings of glass from Monday (inside,
 * from `inner`) to Sunday (out to `outer`). Angles run clockwise from the top.
 */
export function roseLayout({ inner = 0.9, outer = 3, gap = 0.26 } = {}) {
  const span = (Math.PI * 2 - gap) / 24;
  const ring = (outer - inner) / 7;
  return {
    inner,
    outer,
    gap,
    span,
    ring,
    /** where hour h starts (h = 0–24; 0 and 24 both border the mullion) */
    angleOf: (hour) => gap / 2 + hour * span,
    /** inner and outer radius of a day's ring */
    radiiOf: (day) => [inner + day * ring, inner + (day + 1) * ring],
  };
}

/** Which pane (day, hour) a point on the window falls in, or null (centre, mullion, frame). */
export function roseCell(layout, x, y) {
  const r = Math.hypot(x, y);
  if (r < layout.inner || r >= layout.outer) return null;
  const angle = (Math.atan2(x, y) + Math.PI * 2) % (Math.PI * 2);
  const along = angle - layout.gap / 2;
  if (along < 0 || along >= layout.span * 24) return null;
  return {
    day: Math.min(6, Math.floor((r - layout.inner) / layout.ring)),
    hour: Math.min(23, Math.floor(along / layout.span)),
  };
}

/**
 * Where a moment sits on the auction timeline helix: one turn per week, rising with time,
 * "now" at height 0 and angle 0.
 */
export function helixPoint(time, now, { radius = 6, turnMs = 7 * 86_400_000, risePerTurn = 2.2 } = {}) {
  const turns = (new Date(time).getTime() - new Date(now).getTime()) / turnMs;
  const angle = turns * Math.PI * 2;
  return { x: Math.sin(angle) * radius, y: turns * risePerTurn, z: Math.cos(angle) * radius, angle, turns };
}

/** A small seeded random generator, so layouts come out the same every time. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The constellation's layout: a small force simulation in 3D. Linked nodes pull together,
 * all nodes push apart, everything drifts to the middle. Deterministic for the same input.
 * nodes: [{ id }], links: [{ source, target, weight }] → Map(id → { x, y, z }).
 */
export function forceLayout(nodes, links, { iterations = 180, size = 7, seed = 7 } = {}) {
  const rand = seeded(seed);
  const pos = new Map();
  nodes.forEach((n, i) => {
    // start on a sphere (golden spiral), with a little noise
    const k = (i + 0.5) / Math.max(1, nodes.length);
    const phi = Math.acos(1 - 2 * k);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    pos.set(n.id, {
      x: Math.cos(theta) * Math.sin(phi) * size + rand() - 0.5,
      y: Math.cos(phi) * size * 0.6 + rand() - 0.5,
      z: Math.sin(theta) * Math.sin(phi) * size + rand() - 0.5,
    });
  });
  const list = nodes.map((n) => pos.get(n.id));
  const pairs = links.map((l) => [pos.get(l.source), pos.get(l.target), Math.min(3, l.weight ?? 1)]).filter(([a, b]) => a && b);
  for (let it = 0; it < iterations; it += 1) {
    const cool = 1 - it / iterations;
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dz = a.z - b.z;
        const d2 = dx * dx + dy * dy + dz * dz + 0.01;
        const f = (0.9 / d2) * cool;
        a.x += dx * f;
        a.y += dy * f;
        a.z += dz * f;
        b.x -= dx * f;
        b.y -= dy * f;
        b.z -= dz * f;
      }
    }
    for (const [a, b, w] of pairs) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.01;
      const f = ((d - 1.8) / d) * 0.06 * w * cool;
      a.x += dx * f;
      a.y += dy * f;
      a.z += dz * f;
      b.x -= dx * f;
      b.y -= dy * f;
      b.z -= dz * f;
    }
    for (const p of list) {
      p.x *= 1 - 0.01 * cool;
      p.y *= 1 - 0.02 * cool;
      p.z *= 1 - 0.01 * cool;
    }
  }
  return pos;
}
