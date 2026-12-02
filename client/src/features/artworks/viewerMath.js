/** Pure geometry for the artwork viewer (zoom/pan) and the "view in a room" mock-up. */

export const MIN_SCALE = 1;
export const MAX_SCALE = 6;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Largest size of an image with `aspect` (w/h) that fits inside the viewport. */
export function fitSize(viewW, viewH, aspect) {
  if (!viewW || !viewH || !aspect) return { width: 0, height: 0 };
  return viewW / viewH > aspect ? { width: viewH * aspect, height: viewH } : { width: viewW, height: viewW / aspect };
}

/** Keeps the zoomed image covering the viewport edges it overflows (no panning into empty space). */
export function clampPan({ x, y, scale }, fitted, view) {
  const maxX = Math.max(0, (fitted.width * scale - view.width) / 2);
  const maxY = Math.max(0, (fitted.height * scale - view.height) / 2);
  return { x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY), scale };
}

/**
 * Zoom by `factor` around a point (px, py) given relative to the viewport centre, so the
 * spot under the cursor / pinch stays put.
 */
export function zoomAt(state, factor, px, py, fitted, view) {
  const scale = clamp(state.scale * factor, MIN_SCALE, MAX_SCALE);
  const ratio = scale / state.scale;
  const next = { x: px - (px - state.x) * ratio, y: py - (py - state.y) * ratio, scale };
  return scale === MIN_SCALE ? { x: 0, y: 0, scale } : clampPan(next, fitted, view);
}

/** Width of the image to request for the current zoom (sharp on high-DPI screens, capped). */
export const neededWidth = (fittedWidth, scale, dpr = 1) => Math.min(2400, Math.ceil((fittedWidth * scale * dpr) / 200) * 200);

/** The sofa in the room mock-up represents this real width. */
export const SOFA_WIDTH_CM = 210;
export const PRINT_SIZES_CM = [50, 80, 120];

/** Artwork width as a fraction of the sofa width, for a print `printWidthCm` wide. */
export const printToSofaRatio = (printWidthCm) => printWidthCm / SOFA_WIDTH_CM;

/** Whether a wall colour ("#rrggbb") is dark enough to need light text over it (perceived brightness). */
export function isDarkColor(hex) {
  const n = Number.parseInt(String(hex).replace('#', ''), 16);
  if (!Number.isFinite(n)) return false;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
}

export const SOFA_ASPECT = 420 / 150; // the sofa drawing's width / height

/**
 * Lays out the "view in a room" scene in a room `width` × `height` px: a sofa standing on the
 * floor and the artwork (`aspect` = w/h, `printCm` wide) hung above it. When a tall work would
 * run off the top of the wall, the whole scene is drawn smaller (as if stepping back), so the
 * artwork and the sofa keep their true sizes relative to each other and nothing is cut off.
 * `top` is the space to keep clear at the top of the wall.
 */
export function roomLayout({ width, height, aspect, printCm, top = 56 }) {
  const fullSofa = width * 0.52;
  const sofaBottom = height * 0.62 + fullSofa / SOFA_ASPECT;
  const art = (sofaWidth) => {
    const artWidth = sofaWidth * printToSofaRatio(printCm);
    const frame = Math.max(3, artWidth * 0.018);
    const mat = Math.max(4, artWidth * 0.06);
    return { artWidth, artHeight: artWidth / aspect, frame, mat };
  };
  // everything from the top of the frame down to the sofa's feet, at full size
  const full = art(fullSofa);
  const stack = full.artHeight + 2 * (full.frame + full.mat) + height * 0.06 + fullSofa / SOFA_ASPECT;
  const scale = Math.min(1, Math.max(0.2, (sofaBottom - top) / stack));

  const sofaWidth = fullSofa * scale;
  const sofaTop = sofaBottom - sofaWidth / SOFA_ASPECT;
  const { artWidth, artHeight, frame, mat } = art(sofaWidth);
  const artBottom = sofaTop - height * 0.06 * scale;
  return { scale, sofaWidth, sofaTop, artWidth, artHeight, artBottom, frame, mat };
}
