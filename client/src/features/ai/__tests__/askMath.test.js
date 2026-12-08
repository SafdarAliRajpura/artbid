import { describe, expect, it } from 'vitest';
import { formatPrice } from '@/lib/format';
import { matchLine, planChips, withinLabel } from '../askMath';
import { applyDraft, listFilled } from '../draft';

describe('planChips', () => {
  it('shows what the AI understood', () => {
    const chips = planChips({
      colors: [{ name: 'blue', hex: '#2a5bd7' }],
      mediums: ['painting'],
      minPrice: null,
      maxPrice: 30000,
      endingWithinHours: 24,
      status: 'in_auction',
      sort: 'relevance',
    });
    expect(chips.map((c) => c.label)).toEqual([
      'blue',
      'Painting',
      `Under ${formatPrice(30000)}`,
      'Closing within a day',
    ]);
    expect(chips[0].hex).toBe('#2a5bd7');
    expect(
      planChips({ minPrice: 5000, maxPrice: 9000, status: 'sold', sort: 'price_low' }).map((c) => c.label)
    ).toEqual([`${formatPrice(5000)}–${formatPrice(9000)}`, 'Sold', 'Cheapest first']);
    expect(planChips(null)).toEqual([]);
  });

  it('says how soon in plain words', () => {
    expect(withinLabel(168)).toBe('Closing within a week');
    expect(withinLabel(48)).toBe('Closing within 2 days');
    expect(withinLabel(6)).toBe('Closing within 6 hours');
  });

  it('explains each match', () => {
    expect(matchLine({ words: ['ocean', 'waves'], colours: ['blue'], price: 12000 })).toBe(
      `ocean, waves · blue · ${formatPrice(12000)}`
    );
    expect(matchLine({ words: [], colours: [], price: null })).toBe('');
  });
});

describe('applyDraft', () => {
  const empty = { title: '', description: '', medium: '', tags: '', year: '' };
  const draft = {
    titles: ['Blue Hour', 'Tidewater'],
    description: 'A harbour.',
    medium: 'painting',
    tags: ['sea', 'dusk'],
  };

  it('fills the empty fields', () => {
    const { form, filled } = applyDraft(empty, draft);
    expect(form).toMatchObject({
      title: 'Blue Hour',
      description: 'A harbour.',
      medium: 'painting',
      tags: 'sea, dusk',
    });
    expect(listFilled(filled)).toBe('the title, description, medium and tags');
  });

  it("never overwrites the artist's words, and adds to their tags", () => {
    const mine = { ...empty, title: 'My Title', description: 'Mine.', medium: 'printmaking', tags: 'sea, salt' };
    const { form, filled } = applyDraft(mine, draft);
    expect(form).toMatchObject({
      title: 'My Title',
      description: 'Mine.',
      medium: 'printmaking',
      tags: 'sea, salt, dusk',
    });
    expect(filled).toEqual(['tags']);
    expect(listFilled(['tags'])).toBe('the tags');
  });
});
