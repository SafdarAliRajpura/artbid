import { describe, expect, it } from 'vitest';
import { shouldPrefetch } from '@/lib/idlePrefetch';

describe('idle page prefetch', () => {
  it('warms pages on normal connections and when the browser does not say', () => {
    expect(shouldPrefetch(undefined)).toBe(true);
    expect(shouldPrefetch({ effectiveType: '4g' })).toBe(true);
    expect(shouldPrefetch({ effectiveType: '3g' })).toBe(true);
  });

  it('respects data saver and very slow connections', () => {
    expect(shouldPrefetch({ saveData: true, effectiveType: '4g' })).toBe(false);
    expect(shouldPrefetch({ effectiveType: '2g' })).toBe(false);
    expect(shouldPrefetch({ effectiveType: 'slow-2g' })).toBe(false);
  });
});
