import { describe, expect, it } from 'vitest';
import {
  applyAuctionUpdate,
  compactRupees,
  dayLabel,
  delta,
  floorLayout,
  heat,
  labelIndices,
  mergeActivity,
  niceMax,
  strokeLayout,
} from '../adminMath';

describe('admin numbers', () => {
  it('compares with the previous period', () => {
    expect(delta(150, 100)).toEqual({ pct: 50, direction: 'up' });
    expect(delta(50, 100)).toEqual({ pct: -50, direction: 'down' });
    expect(delta(0, 0)).toEqual({ pct: 0, direction: 'flat' });
    expect(delta(5, 0)).toEqual({ pct: null, direction: 'up' });
    expect(delta(null, 3)).toBeNull();
  });

  it('shortens rupee amounts the Indian way', () => {
    expect(compactRupees(950)).toBe('₹950');
    expect(compactRupees(12_500)).toBe('₹12.5k');
    expect(compactRupees(340_000)).toBe('₹3.4L');
    expect(compactRupees(12_000_000)).toBe('₹1.2Cr');
  });

  it('labels calendar days without shifting them', () => {
    expect(dayLabel('2026-12-02')).toBe('2 Dec');
  });

  it('picks nice axis maximums and spaced labels', () => {
    expect(niceMax(73_000)).toBe(100_000);
    expect(niceMax(0)).toBe(1);
    expect(labelIndices(30, 6)).toEqual([0, 6, 12, 17, 23, 29]);
    expect(labelIndices(4, 6)).toEqual([0, 1, 2, 3]);
  });
});

describe('3D layouts', () => {
  it('lays the brushstroke across the canvas, highest on the best day', () => {
    const points = strokeLayout([{ sales: 0 }, { sales: 50 }, { sales: 100 }], { left: -2, right: 2, base: -1, rise: 4 });
    expect(points.map((p) => p.x)).toEqual([-2, 0, 2]);
    expect(points.map((p) => p.y)).toEqual([-1, 1, 3]);
    expect(points[1].share).toBe(0.5);
    expect(strokeLayout([{ sales: 0 }])[0]).toMatchObject({ x: 0, y: -2, share: 0 }); // one quiet day: centred, on the line
  });

  it('arranges plinths in centred rows', () => {
    expect(floorLayout(1)[0]).toMatchObject({ x: 0, z: -0 });
    const six = floorLayout(6, { perRow: 5 });
    expect(six).toHaveLength(6);
    expect(six[5].x).toBeCloseTo(1.15); // half a step aside, between two front lots
    // ten in two rows: the back row is staggered, so no lot stands right behind another
    const ten = floorLayout(10, { perRow: 5 });
    const front = ten.slice(0, 5).map((p) => p.x);
    ten.slice(5).forEach((p) => front.forEach((x) => expect(Math.abs(p.x - x)).toBeGreaterThan(1)));
    expect(six[5].z).toBeLessThan(six[2].z);
  });

  it('warms up as the clock runs down', () => {
    const now = 1_000_000;
    expect(heat(now + 6 * 3600_000, now)).toBe(0);
    expect(heat(now + 3 * 3600_000, now)).toBe(0.5);
    expect(heat(now - 1, now)).toBe(1);
  });
});

describe('live updates', () => {
  it('adds feed items newest first without repeats', () => {
    const a = { type: 'bid', title: 'Rohan bid ₹1,000', at: '1' };
    const b = { type: 'bid', title: 'Aisha bid ₹1,500', at: '2' };
    let list = mergeActivity([], a);
    list = mergeActivity(list, b);
    list = mergeActivity(list, a);
    expect(list).toEqual([b, a]);
    expect(mergeActivity([a], b, 1)).toEqual([b]);
  });

  it('patches one lot on the floor', () => {
    const lots = [
      { auctionId: 'x', currentPrice: 1, bidCount: 0 },
      { auctionId: 'y', currentPrice: 2, bidCount: 1 },
    ];
    const next = applyAuctionUpdate(lots, { auctionId: 'y', currentPrice: 5, bidCount: 2 });
    expect(next[1]).toMatchObject({ currentPrice: 5, bidCount: 2 });
    expect(next[0]).toBe(lots[0]);
  });
});
