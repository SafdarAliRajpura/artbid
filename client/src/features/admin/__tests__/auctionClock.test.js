import { describe, expect, it } from 'vitest';
import { clockLayout, clockWhen, istDayFraction, spreadAngles } from '../adminMath';

const TAU = 2 * Math.PI;
// 8 December 2026, 3:00 pm in India
const now = Date.UTC(2026, 11, 8, 9, 30);
const hoursFromNow = (h) => new Date(now + h * 3_600_000).toISOString();

describe('auction clock', () => {
  it('reads the time of day in Indian time', () => {
    expect(istDayFraction(now)).toBeCloseTo(15 / 24, 6);
    expect(istDayFraction(Date.UTC(2026, 11, 8, 18, 30))).toBeCloseTo(0, 6); // midnight in India
  });

  it('puts each lot on its ring, at the hour it closes or opens', () => {
    const { lots, nowAngle } = clockLayout(
      [
        { id: 'live', status: 'live', endTime: hoursFromNow(3) },
        { id: 'week', status: 'live', endTime: hoursFromNow(50) },
        { id: 'soon', status: 'scheduled', startTime: hoursFromNow(-2 + 24), endTime: hoursFromNow(80) },
        { id: 'done', status: 'ended', endTime: hoursFromNow(-6) },
      ],
      now
    );
    const by = Object.fromEntries(lots.map((l) => [l.id, l]));
    expect(nowAngle).toBeCloseTo((15 / 24) * TAU, 6);
    expect(by.live).toMatchObject({ ring: 'next' });
    expect(by.live.trueAngle).toBeCloseTo((18 / 24) * TAU, 6);
    expect(by.week.ring).toBe('later');
    expect(by.soon.ring).toBe('next'); // opens in 22 hours
    expect(by.soon.trueAngle).toBeCloseTo((13 / 24) * TAU, 6);
    expect(by.done).toMatchObject({ ring: 'past' });
    expect(by.done.trueAngle).toBeCloseTo((9 / 24) * TAU, 6);
    expect(by.live.radius).toBeLessThan(by.week.radius);
    expect(by.done.radius).toBeLessThan(by.live.radius);
  });

  it('spreads lots that close at the same moment', () => {
    const { lots } = clockLayout(
      Array.from({ length: 3 }, (_, i) => ({ id: `l${i}`, status: 'live', endTime: hoursFromNow(5) })),
      now
    );
    const angles = lots.map((l) => l.angle).sort((a, b) => a - b);
    expect(angles[1] - angles[0]).toBeGreaterThan(0.2);
    expect(angles[2] - angles[1]).toBeGreaterThan(0.2);
    // centred on the true time
    expect((angles[0] + angles[2]) / 2).toBeCloseTo(lots[0].trueAngle, 6);
  });

  it('never spreads a crowded ring past a full turn', () => {
    const spread = spreadAngles(Array(40).fill(1), 1);
    const sorted = [...spread].sort((a, b) => a - b);
    expect(sorted.at(-1) - sorted[0]).toBeLessThan(TAU);
  });
});

describe('clock times in words', () => {
  it('says when a lot closes, opens or closed, in Indian time', () => {
    expect(clockWhen({ status: 'live', endTime: hoursFromNow(3) }, now)).toBe('Closes in 3h 0m · 6:00 pm');
    expect(clockWhen({ status: 'scheduled', startTime: hoursFromNow(26) }, now)).toMatch(
      /^Opens in 1d 2h · Wed 9, 5:00 pm$/
    );
    expect(clockWhen({ status: 'ended', endTime: hoursFromNow(-5.5) }, now)).toBe('Closed 5h 30m ago · 9:30 am');
  });
});
