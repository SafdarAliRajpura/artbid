/** Process stages: the sketches and works in progress shown before the finished piece. */

export const MAX_STAGES = 4;

/** Suggested names, by position, for stages the artist hasn't named. */
export const STAGE_PLACEHOLDERS = ['Sketch', 'Underpainting', 'Work in progress', 'Final details'];

export const stageName = (stage, index) => stage?.label?.trim() || `Stage ${index + 1}`;

/**
 * The frames of the reveal: each stage, then the finished piece (the cover image) last.
 * Empty when the artist hasn't shared any stages.
 */
export function revealFrames(artwork) {
  const stages = artwork?.process ?? [];
  const cover = artwork?.images?.[0];
  if (!stages.length || !cover) return [];
  return [
    ...stages.map((stage, index) => ({ ...stage, key: stage.id, name: stageName(stage, index) })),
    { ...cover, key: 'finished', name: 'Finished', note: '' },
  ];
}

/**
 * Why the artist can't change the stages right now ('' when they can). Mirrors the server's rule:
 * locked once the work sells or collectors have started bidding on it.
 */
export function processLockReason(artwork) {
  if (artwork?.status === 'sold') return 'This artwork has sold, so its process can no longer change.';
  const auction = artwork?.latestAuction;
  if (auction && ['scheduled', 'live'].includes(auction.status) && auction.bidCount > 0) {
    return 'Bidding has started, so the process is locked until the auction ends.';
  }
  return '';
}

/**
 * Where the soft edge of the wipe sits, in % of the width, for a blend `t` (0–1) between two
 * frames. It starts just off the left edge and ends just off the right, so t = 0 shows only the
 * earlier frame and t = 1 only the later one.
 */
export const SOFT_EDGE = 9;
export const wipeCentre = (t) => -SOFT_EDGE + Math.min(Math.max(t, 0), 1) * (100 + 2 * SOFT_EDGE);

/** The CSS mask that reveals the later frame up to the wipe. */
export function wipeMask(t) {
  const c = wipeCentre(t);
  return `linear-gradient(90deg, #000 ${(c - SOFT_EDGE).toFixed(2)}%, transparent ${(c + SOFT_EDGE).toFixed(2)}%)`;
}

/** Which two frames are blending at a position `v` (0 … frames − 1) along the reveal, and how far. */
export function blendAt(v, frameCount) {
  const last = Math.max(frameCount - 1, 1);
  const value = Math.min(Math.max(v, 0), last);
  const base = Math.min(Math.floor(value), last - 1);
  return { base, next: base + 1, t: value - base, nearest: Math.round(value) };
}
