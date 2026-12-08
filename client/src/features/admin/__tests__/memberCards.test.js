import { describe, expect, it } from 'vitest';
import { memberFigures, memberNumber, userPlaques } from '../adminMath';

describe('membership cards', () => {
  it('shows a collector’s bids and wins, and an artist’s works, sales and takings', () => {
    expect(memberFigures({ role: 'bidder', stats: { bids: 1, wins: 0 } })).toEqual([
      { label: 'bid', value: '1' },
      { label: 'won', value: '0' },
    ]);
    const artist = memberFigures({ role: 'artist', stats: { artworks: 12, sales: 4, raised: 420000 } });
    expect(artist.map((f) => f.label)).toEqual(['works', 'sold', 'raised']);
    expect(artist[2].value).toMatch(/4\.2\s?L/);
    expect(memberFigures({ role: 'artist', stats: { artworks: 1, sales: 0, raised: 0 } })).toHaveLength(2);
  });

  it('numbers members like a membership roll', () => {
    expect(memberNumber(42)).toBe('No. 0042');
    expect(memberNumber(12345)).toBe('No. 12345');
    expect(memberNumber(undefined)).toBe('');
  });

  it('explains each plaque', () => {
    const plaques = Object.fromEntries(
      userPlaques({ bidder: 40, artist: 8, verified: 3, deactivated: 0 }).map((p) => [p.key, p])
    );
    expect(plaques.verified.context).toBe('38% of artists carry the gold tick');
    expect(plaques.deactivated.context).toBe('Everyone can sign in');
    expect(userPlaques({}).map((p) => p.value)).toEqual([0, 0, 0, 0]);
  });
});
