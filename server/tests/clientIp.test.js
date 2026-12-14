import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveClient } from '../src/utils/clientIp.js';
import { app } from './helpers.js';

const SECRET = 'a-long-random-secret-shared-by-vercel-and-render';
const VISITOR = '203.0.113.5';
const VERCEL = '76.76.21.9'; // the Vercel server that forwarded the request
const CLOUDFLARE = '162.158.235.6';

/** Just enough of an Express request: req.ip (from TRUST_PROXY) and req.get(header). */
const fakeReq = (headers = {}, ip = CLOUDFLARE) => {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return { ip, get: (name) => lower[name.toLowerCase()] };
};

describe('working out the visitor for rate limits', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses req.ip (TRUST_PROXY) when PROXY_SECRET is not set', () => {
    const req = fakeReq({ 'CF-Connecting-IP': VISITOR, 'X-Forwarded-For': `${VISITOR}, ${CLOUDFLARE}` });
    expect(resolveClient(req, '')).toEqual({ ip: CLOUDFLARE, via: 'trust-proxy' });
  });

  it('uses req.ip when the request did not come through Cloudflare', () => {
    expect(resolveClient(fakeReq({}, '127.0.0.1'), SECRET)).toEqual({ ip: '127.0.0.1', via: 'trust-proxy' });
    expect(resolveClient(fakeReq({ 'CF-Connecting-IP': 'not an ip' }, '127.0.0.1'), SECRET).via).toBe('trust-proxy');
  });

  it('straight to the API: the address that connected to Cloudflare', () => {
    const req = fakeReq({ 'CF-Connecting-IP': VISITOR, 'X-Forwarded-For': `${VISITOR}, ${CLOUDFLARE}` });
    expect(resolveClient(req, SECRET)).toEqual({ ip: VISITOR, via: 'cloudflare' });
  });

  it('ignores a forged X-Forwarded-For on direct requests', () => {
    const req = fakeReq({
      'CF-Connecting-IP': VISITOR,
      'X-Forwarded-For': `1.2.3.4, ${VISITOR}, ${CLOUDFLARE}`,
      'X-Real-IP': '1.2.3.4',
    });
    expect(resolveClient(req, SECRET)).toEqual({ ip: VISITOR, via: 'cloudflare' });
  });

  it('through the site: the visitor Vercel forwarded, proven by the shared secret', () => {
    const req = fakeReq({
      'X-Proxy-Secret': SECRET,
      'CF-Connecting-IP': VERCEL,
      'X-Forwarded-For': `${VISITOR}, ${VERCEL}, ${CLOUDFLARE}`,
    });
    expect(resolveClient(req, SECRET)).toEqual({ ip: VISITOR, via: 'vercel' });
  });

  it('reads the entry just before the Vercel server, so earlier entries cannot be planted', () => {
    const req = fakeReq({
      'X-Proxy-Secret': SECRET,
      'CF-Connecting-IP': VERCEL,
      'X-Forwarded-For': `1.2.3.4, ${VISITOR}, ${VERCEL}, ${CLOUDFLARE}`,
    });
    expect(resolveClient(req, SECRET).ip).toBe(VISITOR);
  });

  it('treats a wrong or unset secret as a direct request, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const proof of ['guess', '$PROXY_SECRET']) {
      const req = fakeReq({
        'X-Proxy-Secret': proof,
        'CF-Connecting-IP': VERCEL,
        'X-Forwarded-For': `${VISITOR}, ${VERCEL}, ${CLOUDFLARE}`,
      });
      expect(resolveClient(req, SECRET)).toEqual({ ip: VERCEL, via: 'cloudflare' });
    }
    expect(warn).toHaveBeenCalledTimes(1); // at most once every ten minutes
  });

  it('falls back to the Cloudflare address if the forwarded visitor is not a valid IP', () => {
    const req = fakeReq({ 'X-Proxy-Secret': SECRET, 'CF-Connecting-IP': VERCEL, 'X-Forwarded-For': `junk, ${VERCEL}` });
    expect(resolveClient(req, SECRET)).toEqual({ ip: VERCEL, via: 'cloudflare' });
  });
});

describe('GET /api/health/ip', () => {
  it('echoes only the caller’s own address, uncached', async () => {
    const res = await request(app).get('/api/health/ip').set('X-Forwarded-For', VISITOR);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toEqual({ ip: VISITOR, via: 'trust-proxy' });
  });
});
