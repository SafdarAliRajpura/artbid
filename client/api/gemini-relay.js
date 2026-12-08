import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * POST /api/gemini/<version>/models/<model>:generateContent → Google's Gemini API.
 *
 * Google refuses Gemini calls from the API server's data centre ("User location is not
 * supported"), so the server sends them here instead: this function runs in Mumbai (see
 * vercel.json) and passes each call straight through. The server's own Gemini key rides along in
 * the x-goog-api-key header; nothing is stored here. Only ArtBid's server may use it: it must send
 * the shared AI_RELAY_SECRET, and only generateContent calls are let through.
 */

const GOOGLE = 'https://generativelanguage.googleapis.com';
const ALLOWED = /^v1(beta|alpha)?\/models\/[\w.-]+:generateContent$/;

const digest = (value) => createHash('sha256').update(String(value)).digest();
const sameSecret = (given, expected) => timingSafeEqual(digest(given), digest(expected));

const fail = (res, status, message) =>
  res.status(status).json({ error: { code: status, message, status: 'RELAY_REFUSED' } });

export default async function handler(req, res) {
  const secret = process.env.AI_RELAY_SECRET;
  if (!secret || !sameSecret(req.headers['x-relay-secret'] ?? '', secret)) return fail(res, 403, 'Not allowed');
  if (req.method !== 'POST') return fail(res, 405, 'Use POST');

  const path = [req.query?.path ?? []].flat().join('/');
  if (!ALLOWED.test(path)) return fail(res, 404, 'Only generateContent is relayed');

  try {
    const upstream = await fetch(`${GOOGLE}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': String(req.headers['x-goog-api-key'] ?? '') },
      body: typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}),
      signal: AbortSignal.timeout(55_000),
    });
    res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.status(upstream.status).send(await upstream.text());
  } catch {
    fail(res, 504, "Couldn't reach Gemini in time");
  }
}
