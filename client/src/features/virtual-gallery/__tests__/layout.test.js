import { describe, expect, it } from 'vitest';
import { HALL, artSize, clampToHall, easeInOut, hallLength, placements, viewpoint } from '../layout';

describe('3D hall layout', () => {
  it('alternates artworks between the two walls and staggers them', () => {
    const p = placements(4);
    expect(p.map((a) => a.side)).toEqual(['left', 'right', 'left', 'right']);
    expect(p[0].position.x).toBeLessThan(0);
    expect(p[1].position.x).toBeGreaterThan(0);
    // Right-wall pieces sit between left-wall ones, so neighbours never face each other
    expect(p[1].position.z).toBeLessThan(p[0].position.z);
    expect(p[1].position.z).toBeGreaterThan(p[2].position.z);
  });

  it('makes the hall long enough for every artwork plus margins', () => {
    const count = 12;
    const deepest = Math.min(...placements(count).map((a) => a.position.z));
    expect(-deepest).toBeLessThan(hallLength(count));
  });

  it('caps artwork size for portrait and panoramic pieces', () => {
    expect(artSize(0.8)).toEqual({ width: 1.2000000000000002, height: 1.5 });
    const pano = artSize(4);
    expect(pano.width).toBe(2.4);
    expect(pano.height).toBeCloseTo(0.6);
  });

  it('stands the visitor in front of a piece, facing it', () => {
    const [left, right] = placements(2);
    const v = viewpoint(left);
    expect(v.position.x).toBeGreaterThan(left.position.x);
    expect(v.target).toMatchObject({ x: left.position.x, z: left.position.z });
    expect(viewpoint(right).position.x).toBeLessThan(right.position.x);
    expect(v.position.y).toBe(HALL.eye);
  });

  it('keeps the visitor inside the hall', () => {
    const c = clampToHall({ x: 99, y: 1.6, z: 50 }, 20);
    expect(c.x).toBeLessThan(HALL.width / 2);
    expect(c.z).toBeLessThanOrEqual(1.5);
    expect(clampToHall({ x: 0, y: 1.6, z: -99 }, 20).z).toBeGreaterThan(-20);
  });

  it('eases smoothly from 0 to 1', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
  });
});
