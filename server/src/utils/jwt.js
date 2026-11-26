import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ISSUER = 'artbid-api';

/**
 * Session tokens have no "purpose". Socket tokens carry purpose:"socket" and are rejected
 * by the REST API (see middleware/auth.js), so they can only open a real-time connection.
 */
export function signToken(user, { expiresIn = env.jwtExpiresIn, purpose } = {}) {
  return jwt.sign({ role: user.role, ...(purpose && { purpose }) }, env.jwtSecret, {
    subject: String(user._id),
    expiresIn,
    issuer: ISSUER,
    algorithm: 'HS256',
  });
}

/** Throws TokenExpiredError / JsonWebTokenError on failure. */
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { issuer: ISSUER, algorithms: ['HS256'] });
}
