import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';
import { api, GET_RETRY_DELAYS_MS, MESSAGES } from '../api';

/** Fake transport: each call shifts the next scripted outcome ('timeout' | status number | 'ok'). */
function script(outcomes) {
  const calls = [];
  api.defaults.adapter = async (config) => {
    calls.push(config.method);
    const next = outcomes.shift();
    if (next === 'ok') return { data: { data: 'fine' }, status: 200, statusText: 'OK', headers: {}, config };
    if (next === 'timeout') throw new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED', config);
    const response = { data: { error: { message: `server said ${next}` } }, status: next, statusText: '', headers: {}, config };
    throw new AxiosError(`Request failed with status code ${next}`, 'ERR_BAD_RESPONSE', config, null, response);
  };
  return calls;
}

const totalRetryDelay = GET_RETRY_DELAYS_MS.reduce((a, b) => a + b, 0);

describe('api client resilience', () => {
  const originalAdapter = api.defaults.adapter;
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    api.defaults.adapter = originalAdapter;
  });

  it('retries a GET through a cold start and then succeeds', async () => {
    const calls = script(['timeout', 503, 'ok']);
    const request = api.get('/artworks');
    await vi.advanceTimersByTimeAsync(totalRetryDelay);
    await expect(request).resolves.toMatchObject({ status: 200 });
    expect(calls).toHaveLength(3);
  });

  it('gives up with a friendly message instead of raw axios text', async () => {
    script(['timeout', 'timeout', 'timeout']);
    const request = api.get('/artworks').catch((e) => e);
    await vi.advanceTimersByTimeAsync(totalRetryDelay);
    const error = await request;
    expect(error.message).toBe(MESSAGES.waking);
    expect(error.transient).toBe(true);
    expect(error.status).toBe(0);
  });

  it('never retries writes (a bid must not be sent twice)', async () => {
    const calls = script(['timeout']);
    const error = await api.post('/auctions/x/bids', { amount: 100 }).catch((e) => e);
    expect(calls).toEqual(['post']);
    expect(error.message).toBe(MESSAGES.waking);
  });

  it("shows the API's own message for a 503 it explains, and 'waking up' only when it doesn't", async () => {
    script([503]);
    const ours = await api.post('/artworks/x/ask', {}).catch((e) => e);
    expect(ours.message).toBe('server said 503');
    expect(ours.transient).toBe(true);

    api.defaults.adapter = async (config) => {
      const response = { data: '<html>Service Unavailable</html>', status: 503, statusText: '', headers: {}, config };
      throw new AxiosError('Request failed with status code 503', 'ERR_BAD_RESPONSE', config, null, response);
    };
    const host = await api.post('/artworks/x/ask', {}).catch((e) => e);
    expect(host.message).toBe(MESSAGES.waking);
  });

  it('respects retry: false', async () => {
    const calls = script(['timeout']);
    await api.get('/auth/me', { retry: false }).catch(() => {});
    expect(calls).toHaveLength(1);
  });

  it('keeps the server message for client errors and does not retry them', async () => {
    const calls = script([409]);
    const error = await api.get('/x').catch((e) => e);
    expect(calls).toHaveLength(1);
    expect(error).toMatchObject({ status: 409, message: 'server said 409', transient: false });
  });
});
