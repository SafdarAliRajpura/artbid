import { describe, expect, it } from 'vitest';
import { sideFor } from '../card';

describe('auth page side', () => {
  it('uses the front palette for sign in and the back for sign up', () => {
    expect(sideFor('/login')).toBe('front');
    expect(sideFor('/register')).toBe('back');
    expect(sideFor('/register?role=artist')).toBe('back');
  });
});
