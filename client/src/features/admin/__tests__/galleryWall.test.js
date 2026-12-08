import { describe, expect, it } from 'vitest';
import { artworkPlaques, frameRatio, wallStatus } from '../adminMath';

describe('artworkPlaques', () => {
  it('reads the counts, and only asks for a look when something is hidden', () => {
    const plaques = artworkPlaques({ onShow: 12, available: 7, inAuction: 3, sold: 2, hidden: 1 });
    expect(plaques.map((p) => [p.key, p.value])).toEqual([
      ['onShow', 12],
      ['inAuction', 3],
      ['sold', 2],
      ['hidden', 1],
    ]);
    expect(plaques[0].context).toBe('7 free to auction');
    expect(plaques[3].attention).toBe(true);
    expect(artworkPlaques({}).every((p) => p.value === 0 && !p.attention)).toBe(true);
  });
});

describe('frameRatio', () => {
  it('uses the image shape, within limits, and a portrait shape when unknown', () => {
    expect(frameRatio({ width: 1200, height: 800 })).toBe(1.5);
    expect(frameRatio({ width: 300, height: 1200 })).toBe(0.65);
    expect(frameRatio({ width: 4000, height: 1000 })).toBe(1.8);
    expect(frameRatio(null)).toBe(0.8);
  });
});

describe('wallStatus', () => {
  it('says where each work stands', () => {
    const lot = (status, more = {}) => ({ id: 'a1', status, price: 4200, bids: 1, sold: false, ...more });
    expect(wallStatus({ status: 'sold', lot: lot('ended', { sold: true }) })).toEqual({
      tone: 'sold',
      text: 'Sold for ₹4200',
    });
    expect(wallStatus({ status: 'sold', lot: null }).text).toBe('Sold');
    expect(wallStatus({ status: 'in_auction', lot: lot('live') }).text).toBe('Live · ₹4200 · 1 bid');
    expect(wallStatus({ status: 'in_auction', lot: lot('scheduled') })).toEqual({ tone: 'scheduled', text: 'Opening bid ₹4200' });
    expect(wallStatus({ status: 'available', lot: lot('ended') }).text).toBe('Available · went unsold');
    expect(wallStatus({ status: 'available', lot: null })).toEqual({ tone: 'available', text: 'Available' });
    // a hidden work can't be bought or auctioned, though a sale it made still stands
    expect(wallStatus({ status: 'available', hidden: true, lot: null }).tone).toBe('hidden');
    expect(wallStatus({ status: 'sold', hidden: true, lot: lot('ended', { sold: true }) }).tone).toBe('sold');
  });
});
