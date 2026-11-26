import { env } from '../config/env.js';
import { durationToMs } from './duration.js';

const baseOptions = () => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  path: '/',
});

export function setAuthCookie(res, token) {
  res.cookie(env.cookieName, token, { ...baseOptions(), maxAge: durationToMs(env.jwtExpiresIn) });
}

export function clearAuthCookie(res) {
  res.clearCookie(env.cookieName, baseOptions());
}

/** Cookie first; "Authorization: Bearer <token>" as a fallback for API tools and tests. */
export function readToken(req) {
  const fromCookie = req.cookies?.[env.cookieName];
  if (fromCookie) return fromCookie;

  const header = req.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() || null : null;
}
