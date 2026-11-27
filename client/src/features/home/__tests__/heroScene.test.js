import { describe, expect, it } from 'vitest';
import {
  COMPACT_SLOTS,
  DESKTOP_SLOTS,
  artworkAspect,
  lightPath,
  marqueeDuration,
  parallaxInput,
  pickHangingWorks,
  slotsFor,
} from '../heroScene';

describe('salon hang', () => {
  it('keeps the centre of the wall clear for the headline on desktop', () => {
    for (const slot of DESKTOP_SLOTS) {
      const overlapsCentre = slot.x < 76 && slot.x + slot.w > 24;
      expect(overlapsCentre).toBe(false);
    }
  });

  it('keeps every desktop frame inside the room', () => {
    for (const slot of DESKTOP_SLOTS) {
      expect(slot.x).toBeGreaterThanOrEqual(0);
      expect(slot.x + slot.w).toBeLessThanOrEqual(100);
    }
  });

  it('switches to the compact hang on narrow screens', () => {
    expect(slotsFor(375)).toBe(COMPACT_SLOTS);
    expect(slotsFor(1280)).toBe(DESKTOP_SLOTS);
  });
});

describe('pickHangingWorks', () => {
  const img = { coverImage: { url: 'x', width: 10, height: 10 } };
  const works = [
    { id: 'a', ...img },
    { id: 'b', ...img },
    { id: 'c' }, // no image: skipped
    { id: 'd', ...img },
  ];

  it('hangs the featured work first and never twice', () => {
    expect(pickHangingWorks({ id: 'b', ...img }, works, 3).map((w) => w.id)).toEqual(['b', 'a', 'd']);
  });

  it('works without a featured piece', () => {
    expect(pickHangingWorks(null, works, 8).map((w) => w.id)).toEqual(['a', 'b', 'd']);
  });
});

describe('artworkAspect', () => {
  it('keeps extreme shapes hangable', () => {
    expect(artworkAspect({ coverImage: { width: 3000, height: 1000 } })).toBe(1.35);
    expect(artworkAspect({ coverImage: { width: 500, height: 2000 } })).toBe(0.7);
    expect(artworkAspect({})).toBe(0.8);
  });
});

describe('motion helpers', () => {
  it('keeps the idle light on the wall', () => {
    for (let t = 0; t < 120_000; t += 777) {
      const { x, y } = lightPath(t);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(1);
    }
  });

  it('maps the pointer to a centred parallax input', () => {
    expect(parallaxInput(0.5)).toBe(0);
    expect(parallaxInput(0)).toBe(-1);
    expect(parallaxInput(1)).toBe(1);
    expect(parallaxInput(1.4)).toBe(1);
  });

  it('slows the ticker down as more lots are added', () => {
    expect(marqueeDuration(1)).toBe('24s');
    expect(marqueeDuration(6)).toBe('54s');
  });
});

describe('artist spotlight', async () => {
  const { pickSpotlight, weekIndex } = await import('../ArtistSpotlight');
  const artists = [
    { slug: 'zoya', artworksCount: 3 },
    { slug: 'arjun', artworksCount: 2 },
    { slug: 'empty', artworksCount: 0 },
    { slug: 'meera', artworksCount: 4 },
  ];
  const WEEK = 7 * 24 * 3600 * 1000;

  it('rotates weekly through artists who have work, the same for everyone', () => {
    const picks = [0, 1, 2, 3].map((w) => pickSpotlight(artists, (weekIndex(0) + w) * WEEK + 1000).slug);
    expect(new Set(picks.slice(0, 3)).size).toBe(3); // each eligible artist gets a week
    expect(picks).not.toContain('empty');
    expect(picks[3]).toBe(picks[0]); // and the cycle repeats
  });

  it('handles nobody being eligible', () => {
    expect(pickSpotlight([{ slug: 'x', artworksCount: 0 }])).toBeNull();
  });
});
