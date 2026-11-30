/**
 * Pure helpers for the About page's gallery walk: scrolling down glides the wall sideways,
 * one pixel of scroll for one pixel of walk.
 */

export const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** How far along the walk (0–1) for the pinned section's position. */
export function walkProgress(rectTop, stickyTop, sectionHeight, stageHeight) {
  const travel = sectionHeight - stageHeight;
  return travel > 0 ? clamp01((stickyTop - rectTop) / travel) : 0;
}

/** One step of easing toward the target, for a glide instead of a jerk. Snaps when close. */
export function easeToward(current, target, factor = 0.14) {
  const next = current + (target - current) * factor;
  return Math.abs(target - next) < 0.4 ? target : next;
}

/**
 * Wall offset that centres panel k on screen (clamped to the walk), from each panel's left
 * edge and width in track coordinates.
 */
export function offsetFor(panel, stageWidth, distance) {
  const centre = panel.left + panel.width / 2 - stageWidth / 2;
  return Math.min(distance, Math.max(0, centre));
}

/** The panel nearest the middle of the screen at wall offset x. */
export function panelAt(x, panels, stageWidth) {
  const middle = x + stageWidth / 2;
  let best = 0;
  let bestGap = Infinity;
  panels.forEach((panel, i) => {
    const gap = Math.abs(panel.left + panel.width / 2 - middle);
    if (gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
}
