import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { env } from '../config/env.js';

/**
 * Who is this request from? Used to key the per-visitor rate limits.
 *
 * In production a request reaches the API one of two ways, and they pass through a different
 * number of proxies, so no single TRUST_PROXY value is right for both:
 *
 *   1. the site (artbid-tau.vercel.app/api/…) → Vercel's rewrite → Cloudflare → Render
 *   2. straight to artbid-api.onrender.com     →                     Cloudflare → Render
 *
 * So, once PROXY_SECRET is set:
 *   - Vercel adds the shared secret to every request it forwards (client/vercel.json). When it
 *     matches, the visitor is the address Vercel forwarded: the X-Forwarded-For entry just before
 *     the Vercel server that Cloudflare saw connect (CF-Connecting-IP).
 *   - Otherwise the request came straight through Cloudflare, which sets CF-Connecting-IP to the
 *     address that connected and replaces any value a client sends, so it can't be faked.
 *
 * Without PROXY_SECRET (local development, tests, other hosts) it's Express's req.ip, which
 * follows TRUST_PROXY, exactly as before.
 *
 * @returns {{ ip: string, via: 'vercel' | 'cloudflare' | 'trust-proxy' }}
 */
export function resolveClient(req, secret = env.proxySecret) {
  const fallback = { ip: req.ip, via: 'trust-proxy' };
  if (!secret) return fallback;

  const connected = validIp(req.get('cf-connecting-ip'));
  if (!connected) return fallback;

  const proof = req.get(PROXY_SECRET_HEADER);
  if (proof && sameSecret(proof, secret)) {
    const hops = forwardedFor(req);
    const at = hops.lastIndexOf(connected);
    const visitor = validIp(at > 0 ? hops[at - 1] : hops[0]);
    if (visitor) return { ip: visitor, via: 'vercel' };
  } else if (proof) {
    warnMismatch();
  }
  return { ip: connected, via: 'cloudflare' };
}

/** The key for IP-based rate limits. */
export const clientIp = (req) => resolveClient(req).ip;

export const PROXY_SECRET_HEADER = 'x-proxy-secret';

const digest = (value) => createHash('sha256').update(String(value)).digest();
const sameSecret = (given, expected) => timingSafeEqual(digest(given), digest(expected));

function validIp(value) {
  const ip = String(value ?? '').trim();
  return isIP(ip) ? ip : null;
}

function forwardedFor(req) {
  return String(req.get('x-forwarded-for') ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

// A wrong secret means Vercel and Render disagree (or someone is guessing). Say so, but at most
// every ten minutes: every request through the site would carry it.
let lastWarning = 0;
function warnMismatch() {
  const now = Date.now();
  if (now - lastWarning < 10 * 60 * 1000) return;
  lastWarning = now;
  console.warn(`⚠ ${PROXY_SECRET_HEADER} didn't match PROXY_SECRET. Check that Vercel and Render have the same value.`);
}
