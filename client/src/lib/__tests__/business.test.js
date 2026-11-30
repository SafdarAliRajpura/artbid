import { describe, expect, it } from 'vitest';
import { POLICY, addressLines, readContact, telHref } from '../business';

describe('business contact settings', () => {
  it('splits an address written on one line', () => {
    expect(addressLines(' 12 Example Street | Ahmedabad, Gujarat 380001 |  | India ')).toEqual([
      '12 Example Street',
      'Ahmedabad, Gujarat 380001',
      'India',
    ]);
    expect(addressLines(undefined)).toEqual([]);
  });

  it('builds tel: links with only digits and a leading +', () => {
    expect(telHref('+91 98765-43210')).toBe('tel:+919876543210');
    expect(telHref('(079) 4000 1234')).toBe('tel:07940001234');
  });

  it('reads settings, with safe defaults when nothing is set', () => {
    expect(readContact({})).toEqual({
      name: 'ArtBid',
      email: '',
      phone: '',
      address: [],
      hours: 'Monday to Saturday, 10 am to 6 pm IST',
    });
    expect(readContact({ VITE_CONTACT_EMAIL: ' help@example.com ', VITE_BUSINESS_NAME: 'ArtBid Studio' })).toMatchObject({
      name: 'ArtBid Studio',
      email: 'help@example.com',
    });
  });

  it('promises a payment window that matches the server default', () => {
    expect(POLICY.payWithinHours).toBe(48);
  });
});
