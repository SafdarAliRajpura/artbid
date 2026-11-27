import { describe, expect, it } from 'vitest';
import { BID_STREAM_SIZE, dayLabel, groupByOpeningDay, isClosingSoon, pushBid } from '../floor';

const NOW = new Date('2026-11-27T10:00:00').getTime();
const HOUR = 3_600_000;

describe('auction floor helpers', () => {
  it('flags live lots closing within the hour', () => {
    expect(isClosingSoon({ status: 'live', endTime: new Date(NOW + 30 * 60_000) }, NOW)).toBe(true);
    expect(isClosingSoon({ status: 'live', endTime: new Date(NOW + 3 * HOUR) }, NOW)).toBe(false);
    expect(isClosingSoon({ status: 'scheduled', endTime: new Date(NOW + 10 * 60_000) }, NOW)).toBe(false);
  });

  it('labels days relative to today', () => {
    expect(dayLabel(new Date(NOW + 2 * HOUR), NOW)).toBe('Today');
    expect(dayLabel(new Date(NOW + 20 * HOUR), NOW)).toBe('Tomorrow');
    expect(dayLabel(new Date(NOW + 72 * HOUR), NOW)).toMatch(/\d/);
  });

  it('groups upcoming lots by opening day, keeping order', () => {
    const groups = groupByOpeningDay(
      [
        { id: 'a', startTime: new Date(NOW + HOUR) },
        { id: 'b', startTime: new Date(NOW + 2 * HOUR) },
        { id: 'c', startTime: new Date(NOW + 26 * HOUR) },
      ],
      NOW
    );
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ['Today', ['a', 'b']],
      ['Tomorrow', ['c']],
    ]);
  });

  it('keeps the live bid stream newest-first, unique and short', () => {
    let stream = [];
    for (let i = 0; i < 10; i++) stream = pushBid(stream, { id: `b${i}` });
    stream = pushBid(stream, { id: 'b9' }); // duplicate from a reconnect
    expect(stream).toHaveLength(BID_STREAM_SIZE);
    expect(stream[0].id).toBe('b9');
    expect(new Set(stream.map((b) => b.id)).size).toBe(BID_STREAM_SIZE);
  });
});
