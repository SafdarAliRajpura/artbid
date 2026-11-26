let offsetMs = 0;

/** Current time on the SERVER's clock — use for every countdown. */
export const serverNow = () => Date.now() + offsetMs;

/** Estimate clock difference from an API response's meta.serverTime (half round-trip corrected). */
export function syncServerClock(serverTime, requestStartedAt) {
  if (!serverTime) return;
  const now = Date.now();
  const estimate = new Date(serverTime).getTime() + (now - requestStartedAt) / 2 - now;
  if (Number.isFinite(estimate)) offsetMs = estimate;
}
