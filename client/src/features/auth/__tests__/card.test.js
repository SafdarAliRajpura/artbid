import { describe, expect, it } from 'vitest';
import { PLATES, plateFor, sideFor } from '../card';

describe('auth page side', () => {
  it('uses the front for sign in and the back for sign up', () => {
    expect(sideFor('/login')).toBe('front');
    expect(sideFor('/register')).toBe('back');
    expect(sideFor('/register?role=artist')).toBe('back');
  });

  it('picks the painting by side and role', () => {
    expect(plateFor('front', 'artist')).toBe('signin');
    expect(plateFor('back', 'artist')).toBe('artist');
    expect(plateFor('back', 'bidder')).toBe('collector');
    expect(plateFor('back', null)).toBe('collector');
    for (const key of ['signin', 'collector', 'artist']) {
      expect(PLATES[key].src).toMatch(/^\/auth\/.+\.webp$/);
      expect(['room', 'viewer', 'painter']).toContain(PLATES[key].scene);
    }
  });
});
