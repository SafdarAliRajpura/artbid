/**
 * Geometry of the 3D gallery hall (metres; y is up). Artworks hang alternately on the left and
 * right walls, evenly spaced along the hall, at museum eye height. Kept free of three.js so it
 * can be unit-tested.
 */
export const HALL = { width: 10, height: 5, spacing: 4.2, margin: 4, eye: 1.6, hangCenter: 1.75 };
export const MAX_ART_HEIGHT = 1.5;
export const MAX_ART_WIDTH = 2.4;

/** Hall length for `count` artworks (two walls, so roughly half per side). */
export const hallLength = (count) => Math.max(14, Math.ceil(count / 2) * HALL.spacing + HALL.margin * 2);

/** Physical size of an artwork (metres) from its pixel aspect ratio, capped for the wall. */
export function artSize(aspect) {
  const a = aspect > 0 ? aspect : 0.8;
  let height = MAX_ART_HEIGHT;
  let width = height * a;
  if (width > MAX_ART_WIDTH) {
    width = MAX_ART_WIDTH;
    height = width / a;
  }
  return { width, height };
}

/**
 * Where each artwork hangs. The hall runs along −z from the entrance (z = 0). Left wall is
 * x = −width/2 (facing +x), right wall is x = +width/2 (facing −x).
 */
export function placements(count) {
  const half = HALL.width / 2;
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? 'left' : 'right';
    const row = Math.floor(i / 2);
    const z = -(HALL.margin + row * HALL.spacing + (side === 'right' ? HALL.spacing / 2 : 0));
    return {
      side,
      position: { x: side === 'left' ? -half + 0.05 : half - 0.05, y: HALL.hangCenter, z },
      rotationY: side === 'left' ? Math.PI / 2 : -Math.PI / 2,
    };
  });
}

/** Where to stand (and look) to view artwork `placement` straight on, `distance` metres away. */
export function viewpoint(placement, distance = 2.6) {
  const { x, z } = placement.position;
  const standX = placement.side === 'left' ? x + distance : x - distance;
  return { position: { x: standX, y: HALL.eye, z }, target: { x, y: HALL.hangCenter, z } };
}

/** Keeps the visitor inside the hall, away from the walls. */
export function clampToHall(position, length, wallGap = 0.8) {
  const half = HALL.width / 2 - wallGap;
  return {
    x: Math.min(half, Math.max(-half, position.x)),
    y: position.y,
    z: Math.min(1.5, Math.max(-length + wallGap, position.z)),
  };
}

/** Smooth ease-in-out for camera glides (t in 0–1). */
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
