/** Pure helpers for the "How it works" scroll journey (kept out of three.js so they're testable). */

/** The four stations, each owning a slice of the scroll (0–1). Copy lives with the page. */
export const STATIONS = [
  { key: 'find', start: 0.08, end: 0.3 },
  { key: 'follow', start: 0.3, end: 0.52 },
  { key: 'bid', start: 0.52, end: 0.76 },
  { key: 'win', start: 0.76, end: 1 },
];

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Index of the station on screen at progress p (-1 before the first one starts). */
export function stationAt(p) {
  for (let i = STATIONS.length - 1; i >= 0; i--) if (p >= STATIONS[i].start) return i;
  return -1;
}

/** 0–1 progress through one station. */
export function stationProgress(p, index) {
  const s = STATIONS[index];
  return s ? clamp01((p - s.start) / (s.end - s.start)) : 0;
}

/** Scroll progress through a tall section: 0 when its top reaches the top of the viewport, 1 at its end. */
export function scrollProgress(rectTop, sectionHeight, viewportHeight) {
  const travel = sectionHeight - viewportHeight;
  return travel > 0 ? clamp01(-rectTop / travel) : 0;
}

/**
 * Interpolate keyframes [{ at, ...numbers }] at p with smoothstep easing between neighbours.
 * Every key except `at` is blended, so one table can drive camera position and look target.
 */
export function sampleKeyframes(frames, p) {
  if (p <= frames[0].at) return { ...frames[0] };
  const last = frames[frames.length - 1];
  if (p >= last.at) return { ...last };
  let i = 0;
  while (frames[i + 1].at < p) i++;
  const a = frames[i];
  const b = frames[i + 1];
  const t = smoothstep((p - a.at) / (b.at - a.at));
  const out = { at: p };
  for (const key of Object.keys(a)) if (key !== 'at') out[key] = a[key] + (b[key] - a[key]) * t;
  return out;
}

/** The demo lot's price as you scroll through the bidding station (rounded to the ₹1,000 raise). */
export function demoPrice(p, { start = 48000, end = 56000, step = 1000 } = {}) {
  const t = stationAt(p) >= 2 ? (stationAt(p) > 2 ? 1 : stationProgress(p, 2)) : 0;
  return Math.round((start + (end - start) * t) / step) * step;
}

/** The demo countdown (ms) — it runs down as you scroll, and reaches zero as the piece is won. */
export function demoClock(p, fromMs = 3 * 60_000) {
  const t = clamp01((p - STATIONS[1].start) / (STATIONS[3].start + 0.06 - STATIONS[1].start));
  return Math.round(fromMs * (1 - t));
}

export const formatINR = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const formatMinSec = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
