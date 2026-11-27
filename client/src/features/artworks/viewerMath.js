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
