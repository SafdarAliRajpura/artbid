/**
 * "Through the frame": the About page's scroll journey. Each room has a framed canvas exactly 1/ZOOM
 * the size of the screen (same shape), centred, and the next room lives inside it. Scrolling zooms
 * the camera into the canvas until the next room fills the screen, over and over.
 *
 * `p` is the depth in rooms: p = k means room k fills the screen.
 */

export const ZOOM = 3.2; // how much bigger each room is than the canvas it hangs in
const HOLD = 0.38; // share of each room's scroll spent still, so the label can be read
const FINAL_HOLD = 0.6; // extra scroll (in rooms) to rest on the finale

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Scroll progress through a tall section: 0 when its top reaches the top, 1 at its end. */
export function scrollProgress(rectTop, sectionHeight, viewportHeight) {
  const travel = sectionHeight - viewportHeight;
  return travel > 0 ? clamp01(-rectTop / travel) : 0;
}

/**
 * Depth for a scroll progress t (0–1) through `rooms` rooms: each room rests for a moment,
 * then eases into the next; the last room (the finale) rests at the end.
 */
export function depthAt(t, rooms) {
  const last = rooms - 1;
  const seg = clamp01(t) * (last + FINAL_HOLD);
  const k = Math.floor(seg);
  if (k >= last) return last;
  return k + smoothstep((seg - k - HOLD) / (1 - HOLD));
}

/** Scroll progress (0–1) at which room k is reached and resting (the inverse used by the rail). */
export const progressForRoom = (k, rooms) => Math.min(1, (k + HOLD / 2) / (rooms - 1 + FINAL_HOLD));

/** Scale of room k at depth p (1 = fills the screen; 1/ZOOM = sitting in the previous frame). */
export const roomScale = (k, p) => ZOOM ** (p - k);

/**
 * Rooms worth drawing at depth p: the one we're in (still larger than the screen while we zoom
 * through its canvas) and the next two, nested in its canvas. Earlier rooms are fully off screen.
 */
export function visibleRooms(p, rooms) {
  const first = Math.max(0, Math.floor(p));
  const out = [];
  for (let k = first; k < Math.min(rooms, first + 3); k += 1) out.push(k);
  return out;
}

/** 1 when room k is the one on screen, falling to 0 as you move away (labels, spotlights). */
export const presence = (k, p) => clamp01(1 - Math.abs(p - k) / 0.42);
