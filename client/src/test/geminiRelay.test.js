// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import relay from '../../api/gemini-relay.js';
import vercel from '../../vercel.json';

/** A stand-in for Vercel's response helpers. */
function response() {
  const res = { statusCode: 0, headers: {}, body: '' };
  res.setHeader = (k, v) => (res.headers[k.toLowerCase()] = v);
  res.status = (s) => ((res.statusCode = s), res);
  res.json = (o) => ((res.body = JSON.stringify(o)), res);
  res.send = (b) => ((res.body = b), res);
  return res;
}

const call = async ({ path = 'v1/models/gemini-x:generateContent', secret = 'shh', method = 'POST' } = {}) => {
  const res = response();
  await relay(
    {
      method,
      headers: { ...(secret && { 'x-relay-secret': secret }), 'x-goog-api-key': 'k-123' },
      query: { path },
      body: { contents: [] },
    },
    res
  );
  return res;
};

describe('the Gemini relay', () => {
  const google = vi.fn(
    async () => new Response('{"candidates":[]}', { headers: { 'content-type': 'application/json' } })
  );
  beforeEach(() => {
    vi.stubEnv('AI_RELAY_SECRET', 'shh');
    vi.stubGlobal('fetch', google);
    google.mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("passes the server's generateContent calls through to Google", async () => {
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe('{"candidates":[]}');
    const [url, init] = google.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1/models/gemini-x:generateContent');
    expect(init.headers['x-goog-api-key']).toBe('k-123');
    expect(JSON.parse(init.body)).toEqual({ contents: [] });
  });

  it('refuses anyone without the secret, and anything but generateContent', async () => {
    expect((await call({ secret: '' })).statusCode).toBe(403);
    expect((await call({ secret: 'guess' })).statusCode).toBe(403);
    expect((await call({ method: 'GET' })).statusCode).toBe(405);
    expect((await call({ path: 'v1/models' })).statusCode).toBe(404);
    expect((await call({ path: 'v1/models/x:embedContent' })).statusCode).toBe(404);
    expect((await call({ path: 'v1/models/../../x:generateContent' })).statusCode).toBe(404);
    vi.stubEnv('AI_RELAY_SECRET', '');
    expect((await call()).statusCode).toBe(403);
    expect(google).not.toHaveBeenCalled();
  });

  it('is routed ahead of the rewrite that sends /api to the API server', () => {
    const sources = vercel.rewrites.map((r) => r.source);
    expect(sources.indexOf('/api/gemini/:path*')).toBeGreaterThanOrEqual(0);
    expect(sources.indexOf('/api/gemini/:path*')).toBeLessThan(sources.indexOf('/api/:path*'));
  });
});
