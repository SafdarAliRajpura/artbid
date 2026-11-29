/**
 * Shared pieces for the animated sign-up scenes. Every scene is drawn in a fixed 800 x 1000 "stage"
 * (design units) and scaled to cover whatever box it sits in, keeping a focus point in view.
 */

export const W = 800;
export const H = 1000;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2); // ease in-out
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Small seeded random generator (mulberry32), so the scenes look the same on every visit. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Scale + offset that makes the stage cover a cw x ch box with `focus` (stage coords) as close to
 * the centre as the edges allow. `zoom` > 1 pushes the camera in.
 */
export function coverTransform(cw, ch, focus = [W / 2, H / 2], zoom = 1) {
  const s = Math.max(cw / W, ch / H) * zoom;
  const ox = clamp(cw / 2 - focus[0] * s, cw - W * s, 0);
  const oy = clamp(ch / 2 - focus[1] * s, ch - H * s, 0);
  return { s, ox, oy };
}

/**
 * Two-bone arm (shoulder -> elbow -> hand) reaching for `target`. Picks the elbow that hangs lower,
 * like a relaxed arm. If the target is out of reach the arm straightens towards it.
 */
export function solveArm(shoulder, target, upper, lower) {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const dist = clamp(Math.hypot(dx, dy), Math.abs(upper - lower) + 1e-3, upper + lower - 1e-3);
  const base = Math.atan2(dy, dx);
  const bend = Math.acos(clamp((upper * upper + dist * dist - lower * lower) / (2 * upper * dist), -1, 1));
  const elbowAt = (a) => ({ x: shoulder.x + Math.cos(a) * upper, y: shoulder.y + Math.sin(a) * upper });
  const e1 = elbowAt(base + bend);
  const e2 = elbowAt(base - bend);
  return {
    elbow: e1.y >= e2.y ? e1 : e2,
    hand: { x: shoulder.x + Math.cos(base) * dist, y: shoulder.y + Math.sin(base) * dist },
  };
}

/**
 * The painter's plan: big block-in strokes in a snake across the canvas, then smaller detail
 * strokes. Coordinates are in canvas units (0..w, 0..h); times in seconds.
 */
export function planStrokes(seed, w, h, { cols = 3, rows = 6, details = 8, start = 1 } = {}) {
  const r = rng(seed);
  const strokes = [];
  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let c = 0; c < cols; c++) cells.push([row % 2 ? cols - 1 - c : c, row]);
  }
  const spots = [
    ...cells.map(([c, row]) => ({ x: ((c + 0.5) / cols) * w, y: ((row + 0.5) / rows) * h, big: true })),
    ...Array.from({ length: details }, () => ({ x: (0.15 + r() * 0.7) * w, y: (0.12 + r() * 0.76) * h, big: false })),
  ];
  const keep = (p) => ({ x: clamp(p.x, 0.04 * w, 0.96 * w), y: clamp(p.y, 0.04 * h, 0.96 * h) });
  let t = start;
  for (const spot of spots) {
    const len = (spot.big ? 0.44 : 0.2) * w * (0.8 + r() * 0.4);
    const angle = -0.55 + (r() - 0.5) * 1.2;
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const cx = spot.x + (r() - 0.5) * 0.15 * w;
    const cy = spot.y + (r() - 0.5) * 0.08 * h;
    const bow = (r() - 0.5) * len * 0.5;
    const dur = spot.big ? 0.6 + r() * 0.25 : 0.4 + r() * 0.2;
    strokes.push({
      a: keep({ x: cx - (dir.x * len) / 2, y: cy - (dir.y * len) / 2 }),
      c: keep({ x: cx - dir.y * bow, y: cy + dir.x * bow }),
      b: keep({ x: cx + (dir.x * len) / 2, y: cy + (dir.y * len) / 2 }),
      radius: (spot.big ? 0.15 : 0.06) * w * (0.85 + r() * 0.3),
      start: t,
      end: t + dur,
    });
    t += dur + 0.2 + r() * 0.15;
  }
  return { strokes, end: strokes[strokes.length - 1].end };
}

const bezier = (s, u) => ({
  x: (1 - u) ** 2 * s.a.x + 2 * (1 - u) * u * s.c.x + u * u * s.b.x,
  y: (1 - u) ** 2 * s.a.y + 2 * (1 - u) * u * s.c.y + u * u * s.b.y,
});

/**
 * Where the brush tip is at time t (canvas units), and whether it's touching the canvas.
 * Between strokes it travels (lifted) to the next one; before the first and after the last it
 * comes from / returns to `rest`.
 */
export function tipAt(plan, t, rest) {
  const { strokes } = plan;
  const first = strokes[0];
  if (t <= first.start) {
    const u = ease(clamp(t / first.start, 0, 1));
    return { x: lerp(rest.x, first.a.x, u), y: lerp(rest.y, first.a.y, u), down: false, pressure: 0, radius: 0 };
  }
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (t <= s.end) {
      if (t >= s.start) {
        const u = (t - s.start) / (s.end - s.start);
        const p = bezier(s, ease(u));
        const pressure = Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.6;
        return { ...p, down: true, pressure, radius: s.radius };
      }
      const prev = strokes[i - 1];
      const u = ease((t - prev.end) / (s.start - prev.end));
      const lift = Math.sin(Math.PI * u) * 18;
      return { x: lerp(prev.b.x, s.a.x, u), y: lerp(prev.b.y, s.a.y, u) - lift, down: false, pressure: 0, radius: 0 };
    }
  }
  const last = strokes[strokes.length - 1];
  const u = ease(clamp((t - last.end) / 1.2, 0, 1));
  return { x: lerp(last.b.x, rest.x, u), y: lerp(last.b.y, rest.y, u), down: false, pressure: 0, radius: 0 };
}
