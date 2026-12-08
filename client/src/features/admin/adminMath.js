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
  const size = (row) => (row === rows - 1 ? count - row * perRow : perRow);
  // a row that would line up behind the one in front sits half a step aside, like theatre seats,
  // so its lots and their price labels show between the front ones instead of behind them
  const shifts = [0];
  for (let row = 1; row < rows; row += 1) {
    const aligned = (size(row) - size(row - 1)) % 2 === 0 && shifts[row - 1] === 0;
    shifts.push(aligned ? spacing / 2 : 0);
  }
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / perRow);
    const inRow = size(row);
    const col = i - row * perRow;
    const centred = col - (inRow - 1) / 2;
    out.push({
      row,
      x: centred * spacing + shifts[row],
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

/** The feed's filters: which activity types each chip shows. */
export const FEED_FILTERS = [
  { key: 'all', label: 'All', types: null },
  { key: 'bids', label: 'Bids', types: ['bid'] },
  { key: 'members', label: 'Members', types: ['signup'] },
  { key: 'sales', label: 'Sales', types: ['payment', 'refund', 'auction_ended'] },
  { key: 'messages', label: 'Messages', types: ['message'] },
];

/** The live floor's filters: its feed is only bids and auctions opening and closing. */
export const FLOOR_FILTERS = [
  { key: 'all', label: 'All', types: null },
  { key: 'bids', label: 'Bids', types: ['bid'] },
  { key: 'results', label: 'Results', types: ['auction_ended', 'auction_cancelled'] },
  { key: 'openings', label: 'Openings', types: ['auction_started'] },
];

export function filterActivity(items, key, filters = FEED_FILTERS) {
  const types = filters.find((f) => f.key === key)?.types;
  return types ? items.filter((item) => types.includes(item.type)) : items;
}

/**
 * How a feed item reads on the timeline: money items lead with their amount, and the rest of
 * the title loses it ("Neha bid ₹43,000" → ₹43,000 + "Neha bid on "Water Lilies"").
 */
export function feedLine(item) {
  const text = [item.title, item.detail].filter(Boolean).join(' ');
  if (item.amount == null) return { amount: null, text };
  const title = item.title.replace(/\s*(for\s+)?₹[\d,]+(\.\d+)?/, '').trim();
  return { amount: item.amount, text: [title, item.detail].filter(Boolean).join(' ') };
}

/** Splits the feed (newest first) under "Just now", "Earlier today", "Yesterday" and "Earlier". */
export function groupActivity(items, now = new Date()) {
  const day = (d) => new Date(d).toDateString();
  const today = day(now);
  const yesterday = day(new Date(new Date(now).getTime() - 86_400_000));
  const groups = [];
  for (const item of items) {
    const at = new Date(item.at);
    const label =
      new Date(now) - at < 15 * 60_000
        ? 'Just now'
        : day(at) === today
          ? 'Earlier today'
          : day(at) === yesterday
            ? 'Yesterday'
            : 'Earlier';
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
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
 * The bid lights' layout: a week as a grid on the floor, hours left to right (x), days front to
 * back from Monday (z), centred on the origin.
 */
export function lightGrid({ cols = 24, rows = 7, dx = 0.6, dz = 0.72 } = {}) {
  const x0 = -((cols - 1) * dx) / 2;
  const z0 = -((rows - 1) * dz) / 2;
  return { cols, rows, dx, dz, x0, z0, at: (day, hour) => ({ x: x0 + hour * dx, z: z0 + day * dz }) };
}

/** The light (day, hour) nearest a point on the floor, or null off the grid. */
export function nearestLight(grid, x, z) {
  const hour = Math.round((x - grid.x0) / grid.dx);
  const day = Math.round((z - grid.z0) / grid.dz);
  if (hour < 0 || hour >= grid.cols || day < 0 || day >= grid.rows) return null;
  return { day, hour };
}

/** A light's radius: its area grows with the bids (square root), empty hours stay a faint dot. */
export function lightRadius(count, max, { empty = 0.035, min = 0.045, top = 0.23 } = {}) {
  if (!count || !max) return empty;
  return min + (top - min) * Math.sqrt(Math.min(1, count / max));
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

/* ---------- payments: receipts by period ---------- */

/** A payment that brought money in (not a failed checkout, not a duplicate that was auto-refunded). */
export const isSale = (p) => p.status !== 'failed' && !p.duplicate;

const MONTH = new Intl.DateTimeFormat('en-IN', { month: 'long' });
const MONTH_YEAR = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });

/**
 * Groups payments (newest first) by when they were paid, or started for failed ones: "Today",
 * "Yesterday", "Last 7 days", then by month. Each group carries its takings, number of sales and
 * how much of that went back in refunds.
 */
export function groupPaymentsByPeriod(payments, now = new Date()) {
  const today = new Date(now);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const DAY = 86_400_000;
  const groups = [];
  for (const p of payments) {
    const at = new Date(p.paidAt ?? p.createdAt);
    let key;
    let label;
    if (at >= midnight) [key, label] = ['today', 'Today'];
    else if (at >= midnight - DAY) [key, label] = ['yesterday', 'Yesterday'];
    else if (at >= midnight - 7 * DAY) [key, label] = ['week', 'Last 7 days'];
    else {
      key = `${at.getFullYear()}-${at.getMonth()}`;
      label = (at.getFullYear() === today.getFullYear() ? MONTH : MONTH_YEAR).format(at);
    }
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, label, items: [], total: 0, sales: 0, refunded: 0 };
      groups.push(group);
    }
    group.items.push(p);
    if (isSale(p)) {
      group.total += p.amount;
      group.sales += 1;
      group.refunded += p.amountRefunded ?? 0;
    }
  }
  return groups;
}

/** The Payments page's plaques, from the listing's totals. */
export function paymentPlaques(totals, format) {
  const { paid = 0, refunded = 0, count = 0, failed = 0 } = totals ?? {};
  const sales = `${count} sale${count === 1 ? '' : 's'}`;
  return [
    {
      key: 'paid',
      label: 'Paid in',
      icon: 'coin',
      value: paid,
      money: true,
      context: count ? `${sales} · ${format(Math.round(paid / count))} on average` : 'No sales yet',
    },
    {
      key: 'refunded',
      label: 'Refunded',
      icon: 'undo',
      value: refunded,
      money: true,
      context: refunded ? `${Math.max(1, Math.round((refunded / paid) * 100))}% of takings returned` : 'Nothing refunded',
    },
    {
      key: 'kept',
      label: 'Kept',
      icon: 'payments',
      value: paid - refunded,
      money: true,
      context: 'Paid in, less refunds',
    },
    {
      key: 'failed',
      label: 'Failed checkouts',
      icon: 'ban',
      value: failed,
      context: failed
        ? `${failed} checkout${failed === 1 ? '' : 's'} didn't go through`
        : 'Every checkout went through',
      attention: failed > 0,
    },
  ];
}

/* ---------- auctions: the lot catalogue ---------- */

/** The Auctions page's plaques, from the listing's counts by status; each one filters the catalogue. */
export function auctionPlaques(counts = {}) {
  const n = (key) => counts[key] ?? 0;
  const lots = (k) => `${k} lot${k === 1 ? '' : 's'}`;
  return [
    {
      key: 'live',
      label: 'Live now',
      icon: 'live',
      value: n('live'),
      context: n('live') ? 'Taking bids right now' : 'Nothing running',
    },
    {
      key: 'scheduled',
      label: 'Upcoming',
      icon: 'clock',
      value: n('scheduled'),
      context: n('scheduled') ? 'Waiting to open' : 'None scheduled',
    },
    {
      key: 'ended',
      label: 'Ended',
      icon: 'hammer',
      value: n('ended'),
      context: n('cancelled') ? `${lots(n('cancelled'))} cancelled as well` : 'None cancelled',
    },
    {
      key: 'overdue',
      label: 'Overdue',
      icon: 'coin',
      value: n('overdue'),
      context: n('overdue') ? "Winners who haven't paid in time" : 'Every winner has paid',
      attention: n('overdue') > 0,
    },
  ];
}

/** What a lot card says above its price, and which price it shows. */
export function lotPrice(a) {
  if (a.status === 'scheduled') return { label: 'Starting at', amount: a.startingPrice ?? a.currentPrice };
  if (a.status === 'live') return { label: a.bidCount ? 'Current bid' : 'Starting at', amount: a.currentPrice };
  if (a.status === 'cancelled') return { label: 'Stopped at', amount: a.currentPrice };
  return { label: a.leader ? 'Sold for' : 'Closed at', amount: a.currentPrice };
}

/** A short "time left": 2d 4h, 3h 12m, 14m 05s. */
export function shortLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3_600);
  const m = Math.floor((s % 3_600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

/* ---------- the auction clock ---------- */

const IST_OFFSET_MS = 5.5 * 3_600_000; // India has no daylight saving

/** How far through the day a moment is in Indian time: 0 at midnight, 0.5 at noon. */
export function istDayFraction(date) {
  const ms = new Date(date).getTime() + IST_OFFSET_MS;
  return (((ms % 86_400_000) + 86_400_000) % 86_400_000) / 86_400_000;
}

/** The clock's three rings, inside out: just closed, the next 24 hours, later this week. */
export const CLOCK_RINGS = {
  past: { radius: 1.55, size: 0.42 },
  next: { radius: 2.6, size: 0.6 },
  later: { radius: 3.5, size: 0.5 },
};

/** Spreads angles (sorted, radians) so neighbours sit at least `gap` apart round the circle. */
export function spreadAngles(angles, gap) {
  const n = angles.length;
  if (n < 2) return [...angles];
  const g = Math.min(gap, (2 * Math.PI) / n);
  const out = [...angles];
  for (let pass = 0; pass < 60; pass += 1) {
    let moved = false;
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      const next = j === 0 ? out[j] + 2 * Math.PI : out[j];
      const overlap = g - (next - out[i]);
      if (overlap > 1e-6) {
        out[i] -= overlap / 2;
        out[j] += overlap / 2;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return out;
}

/**
 * Where each lot sits on the auction clock, a 24-hour dial in Indian time with midnight at the
 * top: its angle is the time of day it closes (or opens, for one that hasn't started), and its
 * ring says when: closed in the last day (inside), within the next 24 hours, or later. Lots too
 * close together are spread apart; `trueAngle` keeps the exact time.
 */
export function clockLayout(items, now = Date.now()) {
  const t = new Date(now).getTime();
  const lots = items.map((item) => {
    const at = new Date(item.status === 'scheduled' ? item.startTime : item.endTime).getTime();
    const ring = item.status === 'ended' ? 'past' : at - t <= 86_400_000 ? 'next' : 'later';
    return { ...item, at, ring, trueAngle: istDayFraction(at) * 2 * Math.PI };
  });
  for (const [ring, { radius, size }] of Object.entries(CLOCK_RINGS)) {
    const members = lots.filter((l) => l.ring === ring).sort((a, b) => a.trueAngle - b.trueAngle || a.at - b.at);
    const spread = spreadAngles(
      members.map((l) => l.trueAngle),
      (size * 1.3) / radius
    );
    members.forEach((l, i) => Object.assign(l, { angle: spread[i], radius }));
  }
  return { lots, nowAngle: istDayFraction(t) * 2 * Math.PI };
}

const IST_CLOCK = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
const IST_DATE = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric' });

/**
 * A lot's moment on the auction clock, in words: "Closes in 2h 14m · 6:00 pm",
 * "Opens in 1d 4h · Thu 10, 9:00 am", "Closed 3h 5m ago · 9:00 am". Times are Indian time,
 * with the day added when it isn't today.
 */
export function clockWhen(lot, now = Date.now()) {
  const at = new Date(lot.status === 'scheduled' ? lot.startTime : lot.endTime);
  const ms = at.getTime() - new Date(now).getTime();
  const time = IST_CLOCK.format(at).toLowerCase();
  const day = IST_DATE.format(at) === IST_DATE.format(new Date(now)) ? '' : `${IST_DATE.format(at)}, `;
  const when = `${day}${time}`;
  if (lot.status === 'scheduled') return ms > 0 ? `Opens in ${shortLeft(ms)} · ${when}` : `Opening · ${when}`;
  if (lot.status === 'live') return ms > 0 ? `Closes in ${shortLeft(ms)} · ${when}` : `Closing · ${when}`;
  return `Closed ${shortLeft(-ms)} ago · ${when}`;
}

/* ---------- members ---------- */

/** The Users page plaques: collectors, artists, verified artists and deactivated accounts. */
export function userPlaques(counts = {}) {
  const n = (key) => counts[key] ?? 0;
  const share = n('artist') ? Math.round((n('verified') / n('artist')) * 100) : 0;
  return [
    {
      key: 'bidder',
      label: 'Collectors',
      icon: 'users',
      value: n('bidder'),
      context: n('bidder') ? 'Members who bid and buy' : 'No collectors yet',
    },
    {
      key: 'artist',
      label: 'Artists',
      icon: 'brush',
      value: n('artist'),
      context: n('artist') ? 'Members who sell their work' : 'No artists yet',
    },
    {
      key: 'verified',
      label: 'Verified artists',
      icon: 'check',
      value: n('verified'),
      context: n('verified') ? `${share}% of artists carry the gold tick` : 'No one verified yet',
    },
    {
      key: 'deactivated',
      label: 'Deactivated',
      icon: 'ban',
      value: n('deactivated'),
      context: n('deactivated') ? 'Signed out until reactivated' : 'Everyone can sign in',
    },
  ];
}

/** The big numbers on a membership card: bids and wins, or works, sales and money raised. */
export function memberFigures(member) {
  const s = member.stats ?? {};
  if (member.role === 'artist') {
    return [
      { label: s.artworks === 1 ? 'work' : 'works', value: String(s.artworks ?? 0) },
      { label: 'sold', value: String(s.sales ?? 0) },
      ...(s.raised ? [{ label: 'raised', value: compactRupees(s.raised) }] : []),
    ];
  }
  return [
    { label: s.bids === 1 ? 'bid' : 'bids', value: String(s.bids ?? 0) },
    { label: 'won', value: String(s.wins ?? 0) },
  ];
}

/** 42 → "No. 0042" */
export const memberNumber = (n) => (n ? `No. ${String(n).padStart(4, '0')}` : '');

/* ---------- artworks: the gallery wall ---------- */

/** The artworks page's plaques, from the list's `meta.counts`; each one filters the wall. */
export function artworkPlaques(counts = {}) {
  const n = (key) => counts[key] ?? 0;
  return [
    {
      key: 'onShow',
      label: 'On show',
      icon: 'eye',
      value: n('onShow'),
      context: n('onShow') ? `${n('available')} free to auction` : 'Nothing on the walls yet',
    },
    {
      key: 'inAuction',
      label: 'In auction',
      icon: 'hammer',
      value: n('inAuction'),
      context: n('inAuction') ? 'Live or opening soon' : 'Nothing up for auction',
    },
    {
      key: 'sold',
      label: 'Sold',
      icon: 'coin',
      value: n('sold'),
      context: n('sold') ? 'Gone to a collector' : 'Nothing sold yet',
    },
    {
      key: 'hidden',
      label: 'Hidden',
      icon: 'eyeOff',
      value: n('hidden'),
      context: n('hidden') ? 'Turned to face the wall' : 'Everything on show',
      attention: n('hidden') > 0,
    },
  ];
}

/** A work's shape on the wall: width ÷ height of its first image, kept between tall and wide. */
export function frameRatio(image) {
  const ratio = image?.width && image?.height ? image.width / image.height : 0.8;
  return clamp(Math.round(ratio * 100) / 100, 0.65, 1.8);
}

/**
 * The last line of a work's wall label: where it stands, from its status and its latest lot.
 * `tone` is one of sold (the gallery's red dot), hidden, live, scheduled or available.
 */
export function wallStatus(work, price = (v) => `₹${v}`) {
  const lot = work.lot;
  if (work.status === 'sold') {
    return { tone: 'sold', text: lot?.sold ? `Sold for ${price(lot.price)}` : 'Sold' };
  }
  if (work.hidden) return { tone: 'hidden', text: "Off the site, can't be auctioned" };
  if (work.status === 'in_auction') {
    if (lot?.status === 'scheduled') {
      return { tone: 'scheduled', text: `Opening bid ${price(lot.price)}` };
    }
    if (lot?.status === 'live') {
      return { tone: 'live', text: `Live · ${price(lot.price)} · ${lot.bids} bid${lot.bids === 1 ? '' : 's'}` };
    }
    return { tone: 'live', text: 'In auction' };
  }
  return { tone: 'available', text: lot && !lot.sold ? 'Available · went unsold' : 'Available' };
}
