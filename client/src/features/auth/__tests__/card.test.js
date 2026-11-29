import { describe, expect, it } from 'vitest';
import { fitText, memberNumber, passwordStrength, sideFor } from '../card';

describe('membership card helpers', () => {
  it('scores password strength from 0 to 4', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abc')).toBe(0);
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('abcdefg1')).toBe(2);
    expect(passwordStrength('Abcdefg1')).toBe(3);
    expect(passwordStrength('Abcdefg1!')).toBe(4);
  });

  it('gives a stable member number per email', () => {
    expect(memberNumber('aisha@artbid.test', 2026)).toBe(memberNumber('  AISHA@artbid.test ', 2026));
    expect(memberNumber('aisha@artbid.test', 2026)).toMatch(/^AB·2026·[0-9A-F]{4}$/);
    expect(memberNumber('rohan@artbid.test', 2026)).not.toBe(memberNumber('aisha@artbid.test', 2026));
    expect(memberNumber('', 2026)).toBe('AB·2026·————');
  });

  it('shows the front for sign in and the back for sign up', () => {
    expect(sideFor('/login')).toBe('front');
    expect(sideFor('/register')).toBe('back');
  });

  it('shortens long text for the card', () => {
    expect(fitText('short')).toBe('short');
    expect(fitText('x'.repeat(40), 10)).toBe('xxxxxxxxx…');
  });
});
