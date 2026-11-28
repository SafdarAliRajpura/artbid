import { describe, expect, it } from 'vitest';
import { SEATING, formatClock, paddleNumber, screenState, seatFor, seatPositions } from '../layout';

describe('saleroom layout', () => {
  it('lays out every seat with a centre aisle', () => {
    const seats = seatPositions();
    expect(seats).toHaveLength(SEATING.rows * SEATING.cols);
    const firstRow = seats.filter((s) => s.row === 0).map((s) => s.x);
    const gaps = firstRow.slice(1).map((x, i) => +(x - firstRow[i]).toFixed(3));
    expect(Math.max(...gaps)).toBeGreaterThan(SEATING.spacingX * 2); // the aisle
    expect(Math.abs(firstRow[0] + firstRow.at(-1))).toBeLessThan(0.01); // centred
  });

  it('gives a bidder the same seat every time, skipping taken ones', () => {
    const a = seatFor('bidder-7f3a', 60);
    expect(seatFor('bidder-7f3a', 60)).toBe(a);
    expect(seatFor('bidder-7f3a', 60, [a])).not.toBe(a);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(60);
  });

  it('paints initials (or a fallback bidder code) on the paddle', () => {
    expect(paddleNumber('Aisha Khan')).toBe('AK');
    expect(paddleNumber('Rohan Kumar Shah')).toBe('RS');
    expect(paddleNumber('Zoya')).toBe('ZO');
    expect(paddleNumber('Bidder 2DDB')).toBe('2DDB');
    expect(paddleNumber('Bidder 7f3a')).toBe('7F3A');
    expect(paddleNumber(undefined)).toBe('—');
  });

  it('formats the countdown for the big screen', () => {
    expect(formatClock(2 * 3600_000 + 61_000)).toBe('02:01:01');
    expect(formatClock(39 * 3600_000 + 20 * 60_000 + 22_000)).toBe('1d 15:20');
    expect(formatClock(247_000)).toBe('4:07');
    expect(formatClock(-5)).toBe('0:00');
  });

  it('describes each auction state, urgent in the final minute', () => {
    const now = new Date('2026-11-28T12:00:00Z').getTime();
    expect(screenState({ status: 'live', endTime: now + 45_000, now })).toMatchObject({ label: 'ENDS IN', urgent: true });
    expect(screenState({ status: 'live', endTime: now + 600_000, now }).urgent).toBe(false);
    expect(screenState({ status: 'scheduled', startTime: now + 90_000, now })).toMatchObject({
      label: 'OPENS IN',
      clock: '1:30',
    });
    expect(screenState({ status: 'ended', bidCount: 3, now }).label).toBe('SOLD');
    expect(screenState({ status: 'ended', bidCount: 0, now }).label).toBe('NO SALE');
  });
});
