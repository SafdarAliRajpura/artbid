import { describe, expect, it } from 'vitest';
import { artworkStatusStyle } from '../status';

describe('artworkStatusStyle', () => {
  it('uses one meaning everywhere: red for sold, gold for in auction', () => {
    expect(artworkStatusStyle('sold')).toEqual({ tone: 'danger', dot: 'bg-danger' });
    expect(artworkStatusStyle('in_auction')).toEqual({ tone: 'accent', dot: 'bg-accent' });
  });

  it('treats unknown statuses as available', () => {
    expect(artworkStatusStyle('available').tone).toBe('neutral');
    expect(artworkStatusStyle(undefined)).toEqual(artworkStatusStyle('available'));
  });
});
