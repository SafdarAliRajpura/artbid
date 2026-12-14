import { describe, expect, it } from 'vitest';
import { displayBidder, maskName } from '@/lib/names';
import { formatAmount, formatDuration, formatPrice } from '@/lib/format';
import { validateRegister } from '@/lib/validation';
import { parseTags } from '@/lib/media';

describe('names', () => {
  it('masks other bidders to first name + last initial', () => {
    expect(maskName('Rohan Shah')).toBe('Rohan S.');
    expect(maskName('Aisha')).toBe('Aisha');
    expect(maskName('')).toBe('Collector');
  });

  it('shows "You" for my pseudonym and the pseudonym for everyone else', () => {
    expect(displayBidder({ id: 'b_1', name: 'Bidder 7F3A' }, 'b_1')).toBe('You');
    expect(displayBidder({ id: 'b_2', name: 'Bidder 0C9E' }, 'b_1')).toBe('Bidder 0C9E');
    expect(displayBidder({ id: 'b_2', name: 'Bidder 0C9E' }, null)).toBe('Bidder 0C9E');
    expect(displayBidder(null, 'b_1')).toBe('Collector');
  });
});

describe('format', () => {
  it('formats prices in whole rupees', () => {
    expect(formatPrice(48500)).toBe('₹48,500');
  });

  it('shows paise for payment and refund amounts only when there are some', () => {
    expect(formatAmount(666.67)).toBe('₹666.67');
    expect(formatAmount(1234.5)).toBe('₹1,234.50');
    expect(formatAmount(22500)).toBe('₹22,500');
    expect(formatAmount(666.666)).toBe('₹666.67');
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
