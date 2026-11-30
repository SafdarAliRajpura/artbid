import { describe, expect, it } from 'vitest';
import { ZOOM, depthAt, presence, progressForRoom, roomScale, scrollProgress, visibleRooms } from '../zoom';

const ROOMS = 6;

describe('through the frame: zoom maths', () => {
  it('nests each room exactly inside the previous canvas', () => {
    for (const p of [0, 0.4, 1.7, 3.2]) {
      // room k+1 is always 1/ZOOM the size of room k, i.e. exactly its canvas
      expect(roomScale(2, p) / roomScale(1, p)).toBeCloseTo(1 / ZOOM, 10);
    }
    expect(roomScale(3, 3)).toBe(1);
  });

  it('rests on each room, then eases into the next, and ends on the finale', () => {
    expect(depthAt(0, ROOMS)).toBe(0);
    expect(depthAt(0.05, ROOMS)).toBe(0); // still reading room 0
    expect(depthAt(1, ROOMS)).toBe(ROOMS - 1);
    let prev = 0;
    for (let t = 0; t <= 1.0001; t += 0.005) {
      const p = depthAt(t, ROOMS);
      expect(p).toBeGreaterThanOrEqual(prev - 1e-9); // never zooms back out while scrolling down
      expect(p - prev).toBeLessThan(0.2); // and never jumps
      prev = p;
    }
  });

  it('lands the rail on each room while it is resting', () => {
    for (let k = 0; k < ROOMS; k += 1) expect(depthAt(progressForRoom(k, ROOMS), ROOMS)).toBeCloseTo(k, 6);
  });

  it('draws only the current room and the two nested in it', () => {
    expect(visibleRooms(0, ROOMS)).toEqual([0, 1, 2]);
    expect(visibleRooms(2.6, ROOMS)).toEqual([2, 3, 4]);
    expect(visibleRooms(5, ROOMS)).toEqual([5]);
  });

  it('fades labels in only for the room on screen', () => {
    expect(presence(2, 2)).toBe(1);
    expect(presence(2, 2.2)).toBeGreaterThan(0.4);
    expect(presence(2, 2.5)).toBe(0);
  });

  it('measures scroll through the pinned section', () => {
    expect(scrollProgress(0, 3000, 800)).toBe(0);
    expect(scrollProgress(-1100, 3000, 800)).toBe(0.5);
    expect(scrollProgress(-9999, 3000, 800)).toBe(1);
  });
});
