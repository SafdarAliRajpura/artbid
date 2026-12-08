import axios from 'axios';
import { prefetchAdapter, takePrefetched } from './prefetch';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 15_000,
});

// A GET that public/boot-loader.js already started is answered from that early response
api.interceptors.request.use((config) => {
  if ((config.method ?? 'get') === 'get' && !config.__retryCount) {
    const early = takePrefetched(api.getUri(config));
    if (early) config.adapter = prefetchAdapter(early, axios.getAdapter(api.defaults.adapter));
  }
  return config;
});

let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

const AUTH_ENDPOINTS = ['/auth/me', '/auth/login', '/auth/register'];

/** Delays before automatic retries of idempotent GETs (the free-tier API can take ~30–50 s to wake). */
export const GET_RETRY_DELAYS_MS = [1500, 4000];

export const MESSAGES = {
  waking: "ArtBid's server is waking up. Please try again in a few seconds.",
  server: 'Something went wrong on our side. Please try again.',
};

/** No response at all (network error / timeout) or a gateway error while the API restarts. */
export const isTransientStatus = (status) => status === 0 || status === 502 || status === 503 || status === 504;

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener?.('abort', () => {
      clearTimeout(timer);
      reject(new axios.CanceledError('canceled'));
    });
  });

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error); // keep aborts recognisable

    const config = error.config ?? {};
    const status = error.response?.status ?? 0;
    const url = config.url ?? '';
    const transient = isTransientStatus(status);

    // Retry safe reads automatically so a cold start looks like a slow load, not an error.
    const attempt = config.__retryCount ?? 0;
    const retryable = transient && (config.method ?? 'get') === 'get' && config.retry !== false;
    if (retryable && attempt < GET_RETRY_DELAYS_MS.length && !config.signal?.aborted) {
      await sleep(GET_RETRY_DELAYS_MS[attempt], config.signal);
      return api({ ...config, adapter: api.defaults.adapter, __retryCount: attempt + 1 });
    }

    if (status === 401 && unauthorizedHandler && !AUTH_ENDPOINTS.some((p) => url.startsWith(p))) {
      unauthorizedHandler();
    }

    const payload = error.response?.data?.error;
    // A cold start comes from the host with no message of ours; when our API explains itself, show that
    const message = transient
      ? payload?.message || MESSAGES.waking
      : status >= 500
        ? payload?.message || MESSAGES.server
        : payload?.message;
    const normalised = new Error(message || 'Something went wrong');
    normalised.status = status;
    normalised.transient = transient;
    normalised.details = payload?.details;
    return Promise.reject(normalised);
  }
);

export const unwrap = (response) => response.data.data;

/** { items, meta } for paginated endpoints */
export const unwrapList = (response) => ({ items: response.data.data, meta: response.data.meta });

export const isCanceled = (error) => axios.isCancel(error);
