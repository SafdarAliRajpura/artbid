import { describe, expect, it } from 'vitest';
import { forceLayout, helixPoint, hourRange, istDayHour, roseCell, roseLayout } from '../adminMath';

describe('3D view layouts', () => {
  it('finds the weekday and hour in Indian time', () => {
    expect(istDayHour(new Date('2026-11-30T14:45:00Z'))).toEqual({ day: 0, hour: 20 }); // Mon 8:15 pm IST
    expect(istDayHour(new Date('2026-12-06T19:00:00Z'))).toEqual({ day: 0, hour: 0 }); // Sun 7 pm UTC = Mon 0:30 IST
    expect(hourRange(20)).toBe('8–9 pm');
    expect(hourRange(11)).toBe('11 am–12 pm');
    expect(hourRange(23)).toBe('11 pm–12 am');
  });

  it('lays the rose window out like a clock: midnight at the top, Monday at the centre', () => {
    const rose = roseLayout({ inner: 1, outer: 8, gap: 0.2 });
    expect(rose.ring).toBe(1);
    expect(rose.angleOf(12)).toBeCloseTo(Math.PI, 9); // noon at the bottom
    expect(rose.radiiOf(6)).toEqual([7, 8]);
    const at = (day, hour) => {
      const r = 1.5 + day;
      const a = rose.angleOf(hour + 0.5);
      return roseCell(rose, Math.sin(a) * r, Math.cos(a) * r);
    };
    expect(at(0, 0)).toEqual({ day: 0, hour: 0 });
    expect(at(6, 23)).toEqual({ day: 6, hour: 23 });
    expect(at(3, 17)).toEqual({ day: 3, hour: 17 });
    expect(roseCell(rose, 0, 4)).toBeNull(); // the mullion at midnight
    expect(roseCell(rose, 0.5, 0)).toBeNull(); // the centre
    expect(roseCell(rose, 0, -9)).toBeNull(); // past the frame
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
