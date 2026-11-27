import { describe, expect, it } from 'vitest';
import { greeting, niceMax, studioInsights } from '../insights';

const auction = (over) => ({ id: Math.random().toString(36), status: 'ended', bidCount: 2, currentPrice: 1000, endTime: '2026-11-01', ...over });

describe('studio insights', () => {
  it('totals what sold and counts every bid', () => {
    const result = studioInsights([
      auction({ currentPrice: 16000 }),
      auction({ currentPrice: 9000, bidCount: 4 }),
      auction({ bidCount: 0, currentPrice: 5000 }), // ended unsold: not raised
      auction({ status: 'live', bidCount: 3, currentPrice: 48000 }),
    ]);
    expect(result.raised).toBe(25000);
    expect(result.soldCount).toBe(2);
    expect(result.bidsReceived).toBe(2 + 4 + 0 + 3);
    expect(result.live).toHaveLength(1);
  });

  it('charts the latest sales oldest-first', () => {
    const sales = Array.from({ length: 10 }, (_, i) =>
      auction({ id: `a${i}`, endTime: `2026-11-${String(i + 1).padStart(2, '0')}`, artwork: { title: `Piece ${i}` } })
    );
    const { sales: chart } = studioInsights(sales.reverse());
    expect(chart).toHaveLength(8);
    expect(chart[0].title).toBe('Piece 2');
    expect(chart.at(-1).title).toBe('Piece 9');
  });

  it('greets by time of day', () => {
    expect(greeting(new Date('2026-11-27T08:00:00'))).toBe('Good morning');
    expect(greeting(new Date('2026-11-27T14:00:00'))).toBe('Good afternoon');
    expect(greeting(new Date('2026-11-27T20:00:00'))).toBe('Good evening');
  });

  it('rounds the axis up to a readable maximum', () => {
    expect(niceMax(16000)).toBe(20000);
    expect(niceMax(48000)).toBe(50000);
    expect(niceMax(2200)).toBe(2500);
    expect(niceMax(0)).toBe(1);
  });
});
