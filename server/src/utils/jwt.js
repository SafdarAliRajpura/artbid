import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ISSUER = 'artbid-api';

/**
 * Session tokens have no "purpose" and a unique id (jti) so a single session can be revoked
 * on sign-out. Socket tokens carry purpose:"socket" and are rejected by the REST API (see
 * middleware/auth.js); `sid` links them to the session they came from, so revoking the
 * session also stops its socket token from opening new connections.
 */
export function signToken(user, { expiresIn = env.jwtExpiresIn, purpose, sid } = {}) {
  return jwt.sign({ role: user.role, ...(purpose && { purpose }), ...(sid && { sid }) }, env.jwtSecret, {
    subject: String(user._id),
    expiresIn,
    issuer: ISSUER,
    algorithm: 'HS256',
    jwtid: randomUUID(),
  });
}

/** Throws TokenExpiredError / JsonWebTokenError on failure. */
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { issuer: ISSUER, algorithms: ['HS256'] });
}

/** Payload of a valid token, or null (for sign-out, where an invalid token needs no revoking). */
export function tryVerifyToken(token) {
  try {
    return token ? verifyToken(token) : null;
  } catch {
    return null;
  }
}
