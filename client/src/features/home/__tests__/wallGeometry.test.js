import { describe, expect, it } from 'vitest';
import {
  MAX_VISIBLE_ANGLE,
  clampIndex,
  frameOpacity,
  frameRotation,
  frameSize,
  nextAutoplayIndex,
  relativeAngle,
  sceneRotation,
  wallLayout,
} from '../wallGeometry';

/**
 * Screen-space x of a frame centre, using the CSS rotateY matrix
 * (x' = x·cosθ + z·sinθ) on the point (0, 0, −radius).
 */
function frameX(index, active, step, radius = 500) {
  const theta = ((sceneRotation(active, step) + frameRotation(index, step)) * Math.PI) / 180;
  return -radius * Math.sin(theta);
}

describe('wall direction', () => {
  const step = 28;

  it('hangs the next artworks on the right and the previous ones on the left', () => {
    expect(frameX(5, 4, step)).toBeGreaterThan(0);
    expect(frameX(3, 4, step)).toBeLessThan(0);
    expect(frameX(4, 4, step)).toBeCloseTo(0);
  });

  it('slides the wall left when moving to the next artwork', () => {
    // The frame now in the centre moves left once "next" is pressed.
    expect(frameX(4, 5, step)).toBeLessThan(frameX(4, 4, step));
  });

  it('moves the wall with the pointer when dragging', () => {
    // GalleryWall maps a drag to active = start − dx / pxPerStep.
    const draggedLeft = 4 - -120 / 100; // pointer moved 120px to the left
    expect(frameX(4, draggedLeft, step)).toBeLessThan(frameX(4, 4, step));
    const draggedRight = 4 - 120 / 100; // pointer moved 120px to the right
    expect(frameX(4, draggedRight, step)).toBeGreaterThan(frameX(4, 4, step));
  });
});

describe('wallLayout', () => {
  it('keeps neighbouring frames from overlapping on the wall', () => {
    for (const width of [360, 768, 1200, 1600]) {
      const layout = wallLayout(width);
      const chord = 2 * layout.radius * Math.sin(((layout.step / 2) * Math.PI) / 180);
      expect(layout.maxFrameWidth).toBeLessThan(chord);
    }
  });

  it('keeps the camera outside every visible frame', () => {
    const layout = wallLayout(1200);
    const nearestZ = layout.radius * (1 - Math.cos((MAX_VISIBLE_ANGLE * Math.PI) / 180));
    expect(layout.perspective).toBeGreaterThan(nearestZ);
  });

  it('uses a wider angle step on small screens', () => {
    expect(wallLayout(375).step).toBeGreaterThan(wallLayout(1280).step);
  });
});

describe('frameSize', () => {
  const layout = { frameHeight: 200, maxFrameWidth: 220 };

  it('keeps portrait artworks at full height', () => {
    expect(frameSize({ coverImage: { width: 800, height: 1000 } }, layout)).toEqual({ width: 160, height: 200 });
  });

  it('caps landscape artworks to the maximum width', () => {
    expect(frameSize({ coverImage: { width: 1200, height: 900 } }, layout)).toEqual({ width: 220, height: 165 });
  });

  it('falls back to a 4:5 frame when dimensions are unknown', () => {
    expect(frameSize({}, layout)).toEqual({ width: 160, height: 200 });
  });
});

describe('angles and visibility', () => {
  it('measures angles relative to the active frame', () => {
    expect(relativeAngle(5, 3, 28)).toBe(56);
    expect(relativeAngle(1, 3, 28)).toBe(-56);
  });

  it('fades frames out towards the edge of the room', () => {
    expect(frameOpacity(0)).toBe(1);
    expect(frameOpacity(-40)).toBe(1);
    expect(frameOpacity(77)).toBeCloseTo(0.5);
    expect(frameOpacity(MAX_VISIBLE_ANGLE + 10)).toBe(0);
  });

  it('clamps indexes to the collection', () => {
    expect(clampIndex(-1, 5)).toBe(0);
    expect(clampIndex(9, 5)).toBe(4);
    expect(clampIndex(2.4, 5)).toBe(2.4);
  });
});

describe('nextAutoplayIndex', () => {
  it('walks forward, then turns around at the ends', () => {
    expect(nextAutoplayIndex(1, 1, 3)).toEqual({ index: 2, direction: 1 });
    expect(nextAutoplayIndex(2, 1, 3)).toEqual({ index: 1, direction: -1 });
    expect(nextAutoplayIndex(0, -1, 3)).toEqual({ index: 1, direction: 1 });
  });

  it('stays put with a single artwork', () => {
    expect(nextAutoplayIndex(0, 1, 1)).toEqual({ index: 0, direction: 1 });
  });
});
