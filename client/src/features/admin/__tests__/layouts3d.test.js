import { describe, expect, it } from 'vitest';
import { flowColumn, forceLayout, helixPoint, hourRange, istDayHour, terrainHeight } from '../adminMath';

describe('3D view layouts', () => {
  it('finds the weekday and hour in Indian time', () => {
    expect(istDayHour(new Date('2026-11-30T14:45:00Z'))).toEqual({ day: 0, hour: 20 }); // Mon 8:15 pm IST
    expect(istDayHour(new Date('2026-12-06T19:00:00Z'))).toEqual({ day: 0, hour: 0 }); // Sun 7 pm UTC = Mon 0:30 IST
    expect(hourRange(20)).toBe('8–9 pm');
    expect(hourRange(11)).toBe('11 am–12 pm');
    expect(hourRange(23)).toBe('11 pm–12 am');
  });

  it('smooths the bid landscape between cells and wraps round midnight', () => {
    const grid = Array.from({ length: 7 }, () => Array(24).fill(0));
    grid[2][23] = 10;
    expect(terrainHeight(grid, 10, 23, 2)).toBe(1);
    expect(terrainHeight(grid, 10, 23.5, 2)).toBe(0.5); // halfway to midnight
    expect(terrainHeight(grid, 10, 23, 2.5)).toBe(0.5);
    expect(terrainHeight(grid, 0, 3, 3)).toBe(0);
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

  it('stacks money-flow columns by total', () => {
    const col = flowColumn(
      [
        { id: 'x', total: 300 },
        { id: 'y', total: 100 },
      ],
      { height: 4, gap: 0 }
    );
    expect(col.get('x')).toEqual({ y: 0.5, h: 3 });
    expect(col.get('y')).toEqual({ y: -1.5, h: 1 });
  });
});
