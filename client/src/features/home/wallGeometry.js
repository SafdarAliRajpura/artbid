/**
 * Geometry for the 3D gallery wall.
 *
 * Frames hang on the inside of a cylinder. Frame i sits at angle i·step; the scene
 * rotates by −active·step so the active frame faces the viewer at the back of the
 * room while its neighbours curve towards the camera on both sides.
 */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const toRad = (deg) => (deg * Math.PI) / 180;

/** Frames further round the wall than this are hidden (they would sit beside the camera). */
export const MAX_VISIBLE_ANGLE = 92;
/** Frames start fading out beyond this angle. */
export const FADE_START_ANGLE = 62;

export function wallLayout(width) {
  const compact = width < 640;
  const radius = width * (compact ? 0.7 : 0.38);
  const step = compact ? 40 : 28;
  // Distance between neighbouring frame centres along the wall (chord length).
  const chord = 2 * radius * Math.sin(toRad(step / 2));
  const maxFrameWidth = chord / 1.22;
  const frameHeight = clamp(maxFrameWidth * 1.12, 90, 260);

  return {
    radius,
    step,
    maxFrameWidth,
    frameHeight,
    perspective: radius * 2.4,
    stageHeight: Math.round(clamp(frameHeight * 2.15, 260, 600)),
  };
}

/** Fits an artwork's aspect ratio into the frame box (portrait, square or landscape). */
export function frameSize(artwork, layout) {
  const cover = artwork?.coverImage ?? artwork?.images?.[0];
  const ratio = cover?.width && cover?.height ? clamp(cover.width / cover.height, 0.62, 1.4) : 0.8;
  let height = layout.frameHeight;
  let width = height * ratio;
  if (width > layout.maxFrameWidth) {
    width = layout.maxFrameWidth;
    height = width / ratio;
  }
  return { width: Math.round(width), height: Math.round(height) };
}

/*
 * Direction: CSS rotateY(+θ) swings a point in front of the viewer to the LEFT.
 * Frames are therefore hung at −index·step (so higher indexes sit on the RIGHT) and the
 * scene turns by +active·step. "Next" brings the right-hand frame to the centre, and
 * the wall slides left — the way a visitor expects.
 */
export const frameRotation = (index, step) => -index * step;
export const sceneRotation = (active, step) => active * step;

/** Angle (degrees) of frame `index` relative to the viewer when `active` is centred. */
export const relativeAngle = (index, active, step) => (index - active) * step;

/** 1 near the centre, fading to 0 at MAX_VISIBLE_ANGLE. */
export function frameOpacity(angle) {
  const a = Math.abs(angle);
  if (a <= FADE_START_ANGLE) return 1;
  if (a >= MAX_VISIBLE_ANGLE) return 0;
  return 1 - (a - FADE_START_ANGLE) / (MAX_VISIBLE_ANGLE - FADE_START_ANGLE);
}

export const clampIndex = (value, count) => clamp(value, 0, Math.max(0, count - 1));

/** Next index for autoplay: walks to one end, then turns around (ping-pong). */
export function nextAutoplayIndex(active, direction, count) {
  if (count < 2) return { index: active, direction };
  let dir = direction;
  if (active + dir > count - 1 || active + dir < 0) dir = -dir;
  return { index: active + dir, direction: dir };
}
