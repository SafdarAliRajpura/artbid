import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { prefetchAdapter, takePrefetched } from '@/lib/prefetch';
import { resetServerClock, serverNow, syncServerClock } from '@/lib/clock';
import { HOME_QUERIES } from '@/features/home/queries';
import { SPOTLIGHT_QUERIES, galleryListQuery } from '@/features/gallery/queries';
import { TAB_SORTS, auctionCountQuery, auctionListQuery } from '@/features/auctions/queries';

const early = (status, body, at = Date.now()) => ({
  at,
  promise: Promise.resolve({ status, body, startedAt: at - 300, endedAt: at - 100 }),
});

afterEach(() => {
  delete window.__artbidPrefetch;
  resetServerClock();
});

describe('early responses from the boot loader', () => {
  it('hands each early response out once, and never a stale one', () => {
    window.__artbidPrefetch = { '/api/a': early(200, {}), '/api/old': early(200, {}, Date.now() - 60_000) };
    expect(takePrefetched('/api/a')).toBeInstanceOf(Promise);
    expect(takePrefetched('/api/a')).toBeNull();
    expect(takePrefetched('/api/old')).toBeNull();
    expect(takePrefetched('/api/missing')).toBeNull();
  });

  it('answers a matching GET without a new request', async () => {
    const url = api.getUri({ url: '/artists', params: { limit: 12 } });
    window.__artbidPrefetch = { [url]: early(200, { data: [{ id: 'a1' }], meta: { total: 1 } }) };
    const res = await api.get('/artists', { params: { limit: 12 } });
    expect(res.data.data).toEqual([{ id: 'a1' }]);
    expect(res.prefetchTiming).toBeTruthy();
  });

  it("keeps a guest's 401 from /auth/me behaving like a normal error", async () => {
    window.__artbidPrefetch = { '/api/auth/me': early(401, { error: { message: 'Sign in required' } }) };
    await expect(api.get('/auth/me', { retry: false })).rejects.toMatchObject({ status: 401, message: 'Sign in required' });
  });

  it('falls back to a real request when the early one failed', async () => {
    const fallback = vi.fn(async (config) => ({ data: 'live', status: 200, statusText: 'OK', headers: {}, config }));
    const adapter = prefetchAdapter(Promise.resolve(null), fallback);
    await expect(adapter({})).resolves.toMatchObject({ data: 'live' });
    const adapter503 = prefetchAdapter(Promise.resolve({ status: 503, body: {} }), fallback);
    await adapter503({});
    expect(fallback).toHaveBeenCalledTimes(2);
  });

  it('rejects 4xx as an axios error with the response attached', async () => {
    const adapter = prefetchAdapter(Promise.resolve({ status: 404, body: { error: {} } }), vi.fn());
    const error = await adapter({}).catch((e) => e);
    expect(axios.isAxiosError(error)).toBe(true);
    expect(error.response.status).toBe(404);
  });

  it('syncs the server clock using when the early request actually ran', () => {
    const now = Date.now();
    // fetched 2 s ago with a 200 ms round trip; the server clock was 5 s ahead then
    syncServerClock(new Date(now - 2000 - 100 + 5000).toISOString(), now - 2200, now - 2000);
    expect(serverNow() - Date.now()).toBeGreaterThan(4800);
    expect(serverNow() - Date.now()).toBeLessThan(5200);
  });
});

describe('boot-loader prefetch list', () => {
  const script = readFileSync(resolve(__dirname, '../../../public/boot-loader.js'), 'utf8');
  const listed = (url, params) => {
    const full = api.getUri({ url, params });
    return script.includes(`'${full.replace(/^\/api/, '')}'`);
  };
  const tab = (id) => ({ id, sort: TAB_SORTS[id] });

  it('requests exactly what the homepage asks for', () => {
    expect(listed('/auctions', HOME_QUERIES.live)).toBe(true);
    expect(listed('/auctions', HOME_QUERIES.scheduled)).toBe(true);
    expect(listed('/auctions', HOME_QUERIES.ended)).toBe(true);
    expect(listed('/artworks', HOME_QUERIES.artworks)).toBe(true);
    expect(listed('/artists', HOME_QUERIES.artists)).toBe(true);
  });

  it('requests exactly what the gallery asks for (no filters)', () => {
    expect(listed('/auctions', SPOTLIGHT_QUERIES.live)).toBe(true);
    expect(listed('/auctions', SPOTLIGHT_QUERIES.scheduled)).toBe(true);
    expect(listed('/artworks', SPOTLIGHT_QUERIES.works)).toBe(true);
    expect(listed('/artists', SPOTLIGHT_QUERIES.artists)).toBe(true);
    expect(listed('/artworks', galleryListQuery({ page: 1, sort: 'newest', q: '', medium: '', status: '' }))).toBe(true);
  });

  it('requests exactly what the auction floor asks for (live tab)', () => {
    for (const id of Object.keys(TAB_SORTS)) expect(listed('/auctions', auctionCountQuery(tab(id)))).toBe(true);
    expect(listed('/auctions', auctionListQuery(tab('live'), 1))).toBe(true);
  });

  it('always starts the session check', () => {
    expect(script).toContain("['/auth/me']");
  });
});
