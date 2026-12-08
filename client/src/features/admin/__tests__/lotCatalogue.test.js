import { describe, expect, it } from 'vitest';
import { auctionPlaques, lotPrice, shortLeft } from '../adminMath';

describe('lot catalogue', () => {
  it('says which price a lot shows', () => {
    expect(lotPrice({ status: 'scheduled', startingPrice: 9000, currentPrice: 9000, bidCount: 0 })).toEqual({
      label: 'Starting at',
      amount: 9000,
    });
    expect(lotPrice({ status: 'live', currentPrice: 21000, bidCount: 0 }).label).toBe('Starting at');
    expect(lotPrice({ status: 'live', currentPrice: 24000, bidCount: 3 }).label).toBe('Current bid');
    expect(lotPrice({ status: 'ended', currentPrice: 43000, leader: 'Aisha Khan' }).label).toBe('Sold for');
    expect(lotPrice({ status: 'ended', currentPrice: 26000, leader: null }).label).toBe('Closed at');
    expect(lotPrice({ status: 'cancelled', currentPrice: 12000 }).label).toBe('Stopped at');
  });

  it('writes the time left short', () => {
    expect(shortLeft((2 * 86_400 + 4 * 3_600 + 59) * 1000)).toBe('2d 4h');
    expect(shortLeft((3 * 3_600 + 12 * 60) * 1000)).toBe('3h 12m');
    expect(shortLeft((14 * 60 + 5) * 1000)).toBe('14m 05s');
    expect(shortLeft(-5)).toBe('0m 00s');
  });

  it('gives each plaque a line of context', () => {
    const plaques = Object.fromEntries(
      auctionPlaques({ live: 2, scheduled: 0, ended: 50, cancelled: 1, overdue: 6 }).map((p) => [p.key, p])
    );
    expect(plaques.live).toMatchObject({ value: 2, context: 'Taking bids right now' });
    expect(plaques.scheduled.context).toBe('None scheduled');
    expect(plaques.ended.context).toBe('1 lot cancelled as well');
    expect(plaques.overdue).toMatchObject({ value: 6, attention: true });
    expect(auctionPlaques(undefined).find((p) => p.key === 'overdue')).toMatchObject({
      value: 0,
      context: 'Every winner has paid',
      attention: false,
    });
  });
});
