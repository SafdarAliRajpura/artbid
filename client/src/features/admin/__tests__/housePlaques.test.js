import { describe, expect, it } from 'vitest';
import { housePlaques } from '../HousePlaques';

const totals = {
  collectors: 20,
  artists: 14,
  artworks: 65,
  hiddenArtworks: 0,
  openMessages: 0,
  newCollectors: 4,
  newArtists: 0,
};

describe('house plaques', () => {
  it('gives each count a line of context', () => {
    const plaques = Object.fromEntries(housePlaques({ totals, live: 9, days: 30 }).map((p) => [p.key, p]));
    expect(plaques.collectors.context).toBe('+4 joined in 30 days');
    expect(plaques.artists.context).toBe('No one new in 30 days');
    expect(plaques.artworks.context).toBe('65 on show · 9 live now');
    expect(plaques.hidden).toMatchObject({ context: 'All on show', attention: false });
    expect(plaques.messages).toMatchObject({ context: 'Inbox clear', attention: false });
  });

  it('flags hidden works and unanswered messages', () => {
    const plaques = Object.fromEntries(
      housePlaques({ totals: { ...totals, hiddenArtworks: 1, openMessages: 3 }, live: 0, days: 7 }).map((p) => [
        p.key,
        p,
      ])
    );
    expect(plaques.hidden).toMatchObject({ context: '1 work kept out of the gallery', attention: true });
    expect(plaques.messages).toMatchObject({ context: 'Waiting for a reply', attention: true });
    expect(plaques.artworks.context).toBe('64 on show · 0 live now');
  });
});
