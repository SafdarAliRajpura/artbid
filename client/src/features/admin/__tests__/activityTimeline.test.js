import { describe, expect, it } from 'vitest';
import { FLOOR_FILTERS, feedLine, filterActivity, groupActivity } from '../adminMath';

const now = new Date(2026, 11, 3, 15, 0); // 3 Dec, 3 pm local
const ago = (minutes) => new Date(now.getTime() - minutes * 60_000).toISOString();

describe('activity timeline', () => {
  it('leads money items with their amount', () => {
    expect(feedLine({ title: 'Neha bid ₹43,000', detail: 'on "Water Lilies"', amount: 43000 })).toEqual({
      amount: 43000,
      text: 'Neha bid on "Water Lilies"',
    });
    expect(feedLine({ title: 'Sold for ₹28,500', detail: '"Damayanti"', amount: 28500 }).text).toBe('Sold "Damayanti"');
    expect(feedLine({ title: 'Ravi paid ₹16,500', detail: 'for "Sudden Shower"', amount: 16500 }).text).toBe(
      'Ravi paid for "Sudden Shower"'
    );
    expect(feedLine({ title: 'Rohan joined', detail: 'as a collector' })).toEqual({
      amount: null,
      text: 'Rohan joined as a collector',
    });
  });

  it('groups the feed by when it happened', () => {
    const items = [ago(2), ago(10), ago(60), ago(60 * 20), ago(60 * 24 * 3)].map((at, i) => ({ type: 'bid', at, i }));
    expect(groupActivity(items, now).map((g) => [g.label, g.items.length])).toEqual([
      ['Just now', 2],
      ['Earlier today', 1],
      ['Yesterday', 1],
      ['Earlier', 1],
    ]);
  });

  it('filters by kind', () => {
    const items = ['bid', 'signup', 'payment', 'auction_ended', 'message', 'admin'].map((type) => ({ type }));
    expect(filterActivity(items, 'all')).toHaveLength(6);
    expect(filterActivity(items, 'sales').map((i) => i.type)).toEqual(['payment', 'auction_ended']);
    expect(filterActivity(items, 'members').map((i) => i.type)).toEqual(['signup']);
    const floor = ['bid', 'auction_started', 'auction_ended', 'auction_cancelled'].map((type) => ({ type }));
    expect(filterActivity(floor, 'results', FLOOR_FILTERS).map((i) => i.type)).toEqual([
      'auction_ended',
      'auction_cancelled',
    ]);
    expect(filterActivity(floor, 'openings', FLOOR_FILTERS)).toHaveLength(1);
  });
});
