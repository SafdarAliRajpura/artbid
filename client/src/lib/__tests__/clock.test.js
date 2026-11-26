import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetServerClock, serverNow, syncServerClock } from '../clock';

const T0 = new Date('2026-11-27T10:00:00Z').getTime();

/** Simulates a response: the server clock reads `serverAhead` ms ahead of ours, with the given round trip. */
function sample({ serverAhead, rtt }) {
  const startedAt = Date.now();
  vi.advanceTimersByTime(rtt);
  // The server stamped its time halfway through the round trip.
  syncServerClock(new Date(startedAt + rtt / 2 + serverAhead).toISOString(), startedAt);
}

describe('server clock sync', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
    resetServerClock();
  });
  afterEach(() => vi.useRealTimers());

  it('corrects for the difference between the two clocks', () => {
    sample({ serverAhead: 3000, rtt: 100 });
    expect(serverNow() - Date.now()).toBe(3000);
  });

  it('ignores a slow cold-start response once a good sample exists', () => {
    sample({ serverAhead: 3000, rtt: 80 });
    // Asymmetric 30 s round trip: the naive estimate would be ~15 s off.
    const startedAt = Date.now();
    vi.advanceTimersByTime(30_000);
    syncServerClock(new Date(startedAt + 1000 + 3000).toISOString(), startedAt);
    expect(serverNow() - Date.now()).toBe(3000);
  });

  it('prefers a faster sample over an earlier slower one', () => {
    sample({ serverAhead: 3000, rtt: 900 });
    sample({ serverAhead: 3100, rtt: 60 });
    expect(serverNow() - Date.now()).toBe(3100);
  });

  it('uses even a slow sample when it is the only one', () => {
    sample({ serverAhead: 2000, rtt: 4000 });
    expect(serverNow() - Date.now()).toBe(2000);
  });
});
