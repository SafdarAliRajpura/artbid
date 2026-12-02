import { describe, expect, it } from 'vitest';
import { applyCuration } from '../site';

const live = [{ id: 'a1' }, { id: 'a2' }];
const upcoming = [{ id: 'u1' }];
const artworks = [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }];
const artists = [
  { id: 'p1', slug: 'meera' },
  { id: 'p2', slug: 'zoya' },
];

describe("the admin's homepage picks", () => {
  it('falls back to the automatic choices when nothing is picked', () => {
    const r = applyCuration({ curation: null, live, upcoming, artworks, artists, fallbackSpotlight: artists[0] });
    expect(r.featured.id).toBe('a1');
    expect(r.spotlight.slug).toBe('meera');
    expect(r.artworks.map((w) => w.id)).toEqual(['w1', 'w2', 'w3']);
  });

  it('features the picked lot and artist, and hangs pinned works first in their order', () => {
    const curation = { featuredAuctionId: 'u1', spotlightSlug: 'zoya', pinnedArtworkIds: ['w3', 'w1'] };
    const r = applyCuration({ curation, live, upcoming, artworks, artists, fallbackSpotlight: artists[0] });
    expect(r.featured.id).toBe('u1');
    expect(r.spotlight.slug).toBe('zoya');
    expect(r.artworks.map((w) => w.id)).toEqual(['w3', 'w1', 'w2']);
  });

  it('uses picks fetched separately when they were not in the loaded lists', () => {
    const curation = { featuredAuctionId: 'far', spotlightSlug: 'arjun', pinnedArtworkIds: ['old'] };
    const extras = { featured: { id: 'far' }, spotlight: { id: 'p3', slug: 'arjun' }, pinned: [{ id: 'old' }] };
    const r = applyCuration({ curation, live, upcoming, artworks, artists, extras, fallbackSpotlight: artists[0] });
    expect(r.featured.id).toBe('far');
    expect(r.spotlight.slug).toBe('arjun');
    expect(r.artworks[0].id).toBe('old');
  });

  it('ignores a pick that has gone (ended lot, unknown artist)', () => {
    const curation = { featuredAuctionId: 'gone', spotlightSlug: 'nobody', pinnedArtworkIds: ['missing'] };
    const r = applyCuration({ curation, live, upcoming, artworks, artists, fallbackSpotlight: artists[1] });
    expect(r.featured.id).toBe('a1');
    expect(r.spotlight.slug).toBe('zoya');
    expect(r.artworks).toHaveLength(3);
  });
});
