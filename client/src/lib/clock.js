let offsetMs = 0;
let best = null; // { rtt, at } of the sample the current offset came from

/** Samples slower than this mostly measure network delay, not clock difference. */
const MAX_TRUSTED_RTT_MS = 2000;
/** Re-anchor periodically so a long-open tab follows clock drift. */
const SAMPLE_MAX_AGE_MS = 5 * 60_000;

/** Current time on the SERVER's clock — use for every countdown. */
export const serverNow = () => Date.now() + offsetMs;

/**
 * Estimate the clock difference from an API response's meta.serverTime (half round-trip
 * corrected). The error of each estimate is up to ±RTT/2, so we keep the lowest-RTT sample
 * and ignore slow ones (e.g. a 30 s cold-start response would skew countdowns by ~15 s).
 */
export function syncServerClock(serverTime, requestStartedAt, requestEndedAt = Date.now()) {
  if (!serverTime) return;
  const now = Date.now();
  // requestEndedAt is earlier than now for a response that was fetched ahead of time
  const rtt = requestEndedAt - requestStartedAt;
  const estimate = new Date(serverTime).getTime() + rtt / 2 - requestEndedAt;
  if (!Number.isFinite(estimate) || rtt < 0) return;

  const stale = !best || now - best.at > SAMPLE_MAX_AGE_MS;
  const trusted = rtt <= MAX_TRUSTED_RTT_MS;
  if (!best || (trusted && (stale || rtt <= best.rtt))) {
    offsetMs = estimate;
    best = { rtt, at: now };
  }
}

/** Test helper. */
export function resetServerClock() {
  offsetMs = 0;
  best = null;
}
