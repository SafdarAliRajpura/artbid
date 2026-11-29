import axios from 'axios';

/**
 * Early responses: public/boot-loader.js starts each page's first GET requests about a second
 * before the app code has downloaded, and keeps them in `window.__artbidPrefetch`. When the app
 * then makes the same request, it gets that response instead of starting a new one.
 *
 * It's purely an optimisation: an unknown, stale, failed or already-used entry just means the
 * normal request goes out as usual.
 */
const MAX_AGE_MS = 15_000;

/** The started request for this exact URL (e.g. "/api/artists?limit=12"), at most once. */
export function takePrefetched(url) {
  const store = typeof window === 'undefined' ? null : window.__artbidPrefetch;
  const entry = store?.[url];
  if (!entry || entry.used || Date.now() - entry.at > MAX_AGE_MS) return null;
  entry.used = true;
  return entry.promise;
}

/**
 * An axios adapter that answers from an early response: 2xx resolves, 4xx rejects like a normal
 * axios error (so a guest's 401 from /auth/me behaves exactly as before). A network failure or
 * 5xx falls back to a real request, so retries and "server is waking up" still work.
 */
export function prefetchAdapter(promise, fallback) {
  return async (config) => {
    const hit = await promise; // { status, body, startedAt, endedAt } | null
    if (!hit || hit.status >= 500 || hit.status < 200) return fallback(config);
    const response = {
      data: hit.body,
      status: hit.status,
      statusText: String(hit.status),
      headers: {},
      config,
      request: null,
      // when the request really ran, so the server-clock sync isn't fooled by an "instant" response
      prefetchTiming: { startedAt: hit.startedAt, endedAt: hit.endedAt },
    };
    if (hit.status < 300) return response;
    throw new axios.AxiosError(`Request failed with status code ${hit.status}`, 'ERR_BAD_REQUEST', config, null, response);
  };
}
