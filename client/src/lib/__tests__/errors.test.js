import { describe, expect, it } from 'vitest';
import { errorMessage, toFieldErrors } from '../errors';

const validation = (details) => Object.assign(new Error('Validation failed'), { status: 400, details });

describe('errorMessage', () => {
  it("shows the server's own words for a validation error", () => {
    const err = validation([{ field: 'amount', in: 'body', message: 'Use at most 2 decimal places' }]);
    expect(errorMessage(err)).toBe('Use at most 2 decimal places');
  });

  it('keeps a specific message as it is, and falls back when there is none', () => {
    expect(errorMessage(new Error('This lot is already paid for'))).toBe('This lot is already paid for');
    expect(errorMessage(validation([]))).toBe('Validation failed');
    expect(errorMessage(null, 'It could not be saved')).toBe('It could not be saved');
  });

  it('toFieldErrors still maps details to fields', () => {
    expect(toFieldErrors(validation([{ field: 'link', message: 'Use a full link' }]))).toEqual({ link: 'Use a full link' });
  });
});
