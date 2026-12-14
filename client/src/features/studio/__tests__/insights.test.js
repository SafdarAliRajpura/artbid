import { describe, expect, it } from 'vitest';
import { greeting, niceMax } from '../insights';

describe('studio insights', () => {
  it('greets by time of day', () => {
    expect(greeting(new Date('2026-11-27T08:00:00'))).toBe('Good morning');
    expect(greeting(new Date('2026-11-27T14:00:00'))).toBe('Good afternoon');
    expect(greeting(new Date('2026-11-27T20:00:00'))).toBe('Good evening');
  });

  it('rounds the axis up to a readable maximum', () => {
    expect(niceMax(16000)).toBe(20000);
    expect(niceMax(48000)).toBe(50000);
    expect(niceMax(2200)).toBe(2500);
    expect(niceMax(0)).toBe(1);
  });
});
