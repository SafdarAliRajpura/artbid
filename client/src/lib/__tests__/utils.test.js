import { describe, expect, it } from 'vitest';
import { displayBidder, maskName } from '@/lib/names';
import { formatDuration, formatPrice } from '@/lib/format';
import { validateRegister } from '@/lib/validation';
import { parseTags } from '@/lib/media';

describe('names', () => {
  it('masks other bidders to first name + last initial', () => {
    expect(maskName('Rohan Shah')).toBe('Rohan S.');
    expect(maskName('Aisha')).toBe('Aisha');
    expect(maskName('')).toBe('Collector');
  });

  it('shows "You" for the current user', () => {
    expect(displayBidder({ id: 'u1', name: 'Rohan Shah' }, 'u1')).toBe('You');
    expect(displayBidder({ id: 'u2', name: 'Aisha Khan' }, 'u1')).toBe('Aisha K.');
  });
});

describe('format', () => {
  it('formats prices in whole rupees', () => {
    expect(formatPrice(48500)).toBe('₹48,500');
  });

  it('describes durations compactly', () => {
    expect(formatDuration(26 * 60 * 60_000)).toBe('1 day 2 h');
    expect(formatDuration(45 * 60_000)).toBe('45 min');
    expect(formatDuration(0)).toBe('—');
  });
});

describe('form helpers', () => {
  it('normalises and de-duplicates tags', () => {
    expect(parseTags(' Sunset, sunset,  CITY ,')).toEqual(['sunset', 'city']);
  });

  it('reports every invalid registration field', () => {
    const errors = validateRegister({ name: 'A', email: 'bad', password: 'short', confirmPassword: 'x' });
    expect(Object.keys(errors)).toEqual(expect.arrayContaining(['name', 'email', 'password', 'confirmPassword']));
  });
});
