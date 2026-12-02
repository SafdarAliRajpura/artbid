import { describe, expect, it } from 'vitest';
import { isUndeliverable, sendEmail } from '../src/services/email.service.js';

describe('email to test addresses', () => {
  it('recognises reserved test domains', () => {
    expect(isUndeliverable('rohan@artbid.test')).toBe(true);
    expect(isUndeliverable('ArtBid <no-reply@artbid.test>')).toBe(true);
    expect(isUndeliverable('someone@example')).toBe(true);
    expect(isUndeliverable('a@b.invalid')).toBe(true);
    expect(isUndeliverable('collector@gmail.com')).toBe(false);
    expect(isUndeliverable('asha@example.com')).toBe(false); // example.com is a real domain name
    expect(isUndeliverable('me@contest.in')).toBe(false);
  });

  it('skips them instead of sending', async () => {
    await expect(sendEmail({ to: 'rohan@artbid.test', subject: 'You won', text: 'x' })).resolves.toEqual({
      skipped: true,
      reason: 'undeliverable',
    });
  });
});
