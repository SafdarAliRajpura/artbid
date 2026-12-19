import { User, isRevoked } from '../models/index.js';
import { ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../utils/jwt.js';
import { readToken, clearAuthCookie } from '../utils/authCookie.js';
import { ok } from '../utils/respond.js';

async function resolveUser(req) {
  const token = readToken(req);
  if (!token) return null;

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    throw ApiError.unauthorized(
      err.name === 'TokenExpiredError'
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid session. Please sign in again.'
    );
  }

  // Socket-only tokens must never act as API sessions
  if (payload.purpose) throw ApiError.unauthorized('Invalid session. Please sign in again.');

  // Signed out on this device: the token is still cryptographically valid but revoked
  if (await isRevoked(payload.jti)) throw ApiError.unauthorized('You have signed out. Please sign in again.');

  req.auth = payload;
  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('This account no longer exists');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');
  if (user.issuedBeforePasswordChange(payload.iat)) {
    throw ApiError.unauthorized('Your password was changed. Please sign in again.');
  }
  return user;
}

/**
 * For "who am I?": a visitor who sent no session at all is simply a guest (200, no user),
 * not an error. A session that is sent but expired, revoked or deactivated still fails.
 */
export function guestWithoutSession(req, res, next) {
  if (!readToken(req)) return ok(res, null);
  next();
}

export async function authenticate(req, res, next) {
  try {
    const user = await resolveUser(req);
    if (!user) throw ApiError.unauthorized('Please sign in to continue');
    req.user = user;
    next();
  } catch (err) {
    if (err.statusCode === 401) clearAuthCookie(res);
    next(err);
  }
}

export async function optionalAuth(req, res, next) {
  try {
    req.user = await resolveUser(req);
  } catch {
    clearAuthCookie(res);
    req.user = null;
  }
  next();
}

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized('Please sign in to continue'));
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`Only ${roles.join(' or ')} accounts can do this`));
    }
    next();
  };

export const requireArtist = requireRole(ROLES.ARTIST);
export const requireBidder = requireRole(ROLES.BIDDER);
export const requireAdmin = requireRole(ROLES.ADMIN);
