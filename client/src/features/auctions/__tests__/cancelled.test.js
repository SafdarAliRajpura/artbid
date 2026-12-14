import { describe, expect, it } from 'vitest';
import { cancelledCopy } from '../cancelled';

describe('cancelledCopy', () => {
  it('never claims "before it opened" when ArtBid stopped the sale (it may have been live)', () => {
    const copy = cancelledCopy('admin');
    expect(Object.values(copy).join(' ')).not.toMatch(/before/i);
    expect(copy.bidder).toMatch(/ArtBid cancelled/);
    expect(copy.studio).toBe('Cancelled by ArtBid');
  });

  it('keeps the artist wording for an artist cancel, which only happens before opening', () => {
    const copy = cancelledCopy('artist');
    expect(copy.headline).toBe('This auction was cancelled before it opened.');
    expect(copy.bidder).toBe('The artist cancelled this auction');
  });

  it('falls back to neutral words when nobody is recorded', () => {
    for (const who of ['', undefined, null]) {
      const copy = cancelledCopy(who);
      expect(copy.headline).toBe('This auction was cancelled.');
      expect(Object.values(copy).join(' ')).not.toMatch(/artist|ArtBid|before/);
    }
  });
});
