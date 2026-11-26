/**
 * Layout and motion helpers for the "Night Gallery" hero.
 *
 * Slots are a hand-composed salon hang around the headline: x / y are the frame's
 * top-left corner as % of the room, w is the frame width as % of the room width.
 * depth drives parallax (bigger = closer = moves more); rot is the hang angle.
 */

export const DESKTOP_SLOTS = [
  { x: 2, y: 9, w: 14, depth: 0.9, rot: -1.5 },
  { x: 17.5, y: 13, w: 6.5, depth: 0.35, rot: 1.5 },
  { x: 4, y: 55, w: 10, depth: 0.6, rot: 1 },
  { x: 16, y: 51, w: 7, depth: 1.2, rot: -1.5 },
  { x: 83, y: 8, w: 14, depth: 0.7, rot: 2 },
  { x: 76, y: 15, w: 6, depth: 0.3, rot: -1 },
  { x: 85, y: 53, w: 11, depth: 1, rot: -2 },
  { x: 76.5, y: 55, w: 7, depth: 0.5, rot: 1 },
];

/** On narrow screens four frames frame the headline from the corners, dimmed behind the text. */
export const COMPACT_SLOTS = [
  { x: -6, y: 3, w: 36, depth: 0.6, rot: -4 },
  { x: 70, y: 2, w: 32, depth: 0.9, rot: 3 },
  { x: -4, y: 73, w: 30, depth: 1, rot: 2 },
  { x: 72, y: 72, w: 32, depth: 0.5, rot: -3 },
];

export const COMPACT_BREAKPOINT = 900;
/** The picture rail the wires hang from, as % of the room height. */
export const RAIL_Y = 3.5;

export const slotsFor = (width) => (width < COMPACT_BREAKPOINT ? COMPACT_SLOTS : DESKTOP_SLOTS);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** width ÷ height of an artwork, kept within shapes that hang well on the wall. */
export function artworkAspect(artwork) {
  const cover = artwork?.coverImage ?? artwork?.images?.[0];
  if (!cover?.width || !cover?.height) return 0.8;
  return clamp(cover.width / cover.height, 0.7, 1.35);
}

/** Featured auction artwork first, then the rest without duplicates, up to `count`. */
export function pickHangingWorks(featuredArtwork, artworks, count) {
  const seen = new Set();
  const out = [];
  for (const work of [featuredArtwork, ...artworks]) {
    if (!work?.id || seen.has(work.id)) continue;
    if (!(work.coverImage ?? work.images?.[0])) continue;
    seen.add(work.id);
    out.push(work);
    if (out.length === count) break;
  }
  return out;
}

export const lerp = (from, to, amount) => from + (to - from) * amount;

/** Idle light path: a slow Lissajous drift across the wall (normalised 0–1 coordinates). */
export function lightPath(timeMs) {
  return {
    x: 0.5 + 0.34 * Math.sin(timeMs * 0.00019),
    y: 0.4 + 0.2 * Math.sin(timeMs * 0.00031 + 1.2),
  };
}

/** Pointer position → parallax input in −1…1, centred on the room. */
export const parallaxInput = (normalised) => clamp((normalised - 0.5) * 2, -1, 1);

/** Ticker scroll duration grows with the number of lots so the speed stays readable. */
export const marqueeDuration = (itemCount) => `${Math.max(24, itemCount * 9)}s`;
