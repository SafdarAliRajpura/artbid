import { describe, expect, it } from 'vitest';
import { forceLayout, helixPoint, hourRange, istDayHour, lightGrid, lightRadius, nearestLight } from '../adminMath';

describe('3D view layouts', () => {
  it('finds the weekday and hour in Indian time', () => {
    expect(istDayHour(new Date('2026-11-30T14:45:00Z'))).toEqual({ day: 0, hour: 20 }); // Mon 8:15 pm IST
    expect(istDayHour(new Date('2026-12-06T19:00:00Z'))).toEqual({ day: 0, hour: 0 }); // Sun 7 pm UTC = Mon 0:30 IST
    expect(hourRange(20)).toBe('8–9 pm');
    expect(hourRange(11)).toBe('11 am–12 pm');
    expect(hourRange(23)).toBe('11 pm–12 am');
  });

  it('lays the bid lights out as a week grid and finds the light under a point', () => {
    const grid = lightGrid({ dx: 1, dz: 2 });
    expect(grid.at(0, 0)).toEqual({ x: -11.5, z: -6 }); // Monday, midnight: back left
    expect(grid.at(6, 23)).toEqual({ x: 11.5, z: 6 }); // Sunday, 11 pm: front right
    expect(nearestLight(grid, -11.2, -5.4)).toEqual({ day: 0, hour: 0 });
    expect(nearestLight(grid, 5.6, 0.9)).toEqual({ day: 3, hour: 17 });
    expect(nearestLight(grid, -13, 0)).toBeNull();
    expect(nearestLight(grid, 0, 8)).toBeNull();
  });

  it('sizes a light by its bids: area grows with the count, empty hours are a dot', () => {
    expect(lightRadius(0, 8)).toBe(0.035);
    expect(lightRadius(8, 8)).toBeCloseTo(0.23, 9);
    expect(lightRadius(2, 8)).toBeCloseTo(0.045 + 0.185 * 0.5, 9);
    expect(lightRadius(3, 0)).toBe(0.035);
  });

  it('winds the timeline helix one turn a week, with now at zero', () => {
    const now = Date.parse('2026-12-02T00:00:00Z');
    expect(helixPoint(now, now)).toMatchObject({ y: 0, turns: 0 });
    const week = helixPoint(now + 7 * 86_400_000, now, { risePerTurn: 2 });
    expect(week.y).toBe(2);
    expect(week.x).toBeCloseTo(0, 6);
    expect(helixPoint(now - 3.5 * 86_400_000, now).z).toBeCloseTo(-6, 6);
  });

  it('lays out the constellation the same way every time, linked nodes closer', () => {
    const nodes = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
    const links = [{ source: 'a', target: 'b', weight: 3 }];
    const one = forceLayout(nodes, links);
    const two = forceLayout(nodes, links);
    expect(one.get('a')).toEqual(two.get('a'));
    const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
    expect(dist(one.get('a'), one.get('b'))).toBeLessThan(dist(one.get('c'), one.get('d')));
  });
});
