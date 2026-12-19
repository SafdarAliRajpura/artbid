import bcrypt from 'bcryptjs';
import { User, ArtistProfile, revokeToken } from '../models/index.js';
import { ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/respond.js';
import { signToken, tryVerifyToken } from '../utils/jwt.js';
import { setAuthCookie, clearAuthCookie, readToken } from '../utils/authCookie.js';
import { buildSession } from '../services/auth.service.js';
import { publishActivity, ACTIVITY } from '../services/adminFeed.js';

let dummyHashPromise;
const getDummyHash = () => (dummyHashPromise ??= User.hashPassword('artbid-timing-equaliser'));

const invalidCredentials = () => ApiError.unauthorized('Invalid email or password');

export async function register(req, res) {
  const { name, email, password, role } = req.valid.body;

  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists', [
      { field: 'email', in: 'body', message: 'This email is already registered' },
    ]);
  }

  const user = await User.create({
    name,
    email,
    role,
    passwordHash: await User.hashPassword(password),
    lastLoginAt: new Date(),
  });

  if (role === ROLES.ARTIST) {
    try {
      await ArtistProfile.create({ user: user._id, displayName: name });
    } catch (err) {
      await User.deleteOne({ _id: user._id });
      throw err;
    }
  }

  setAuthCookie(res, signToken(user));
  publishActivity({
    type: ACTIVITY.SIGNUP,
    title: `${name} joined`,
    detail: role === ROLES.ARTIST ? 'as an artist' : 'as a collector',
    role,
  });
  created(res, await buildSession(user));
}

export async function login(req, res) {
  const { email, password } = req.valid.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    await bcrypt.compare(password, await getDummyHash());
    throw invalidCredentials();
  }

  if (!(await user.comparePassword(password))) throw invalidCredentials();
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');

  user.lastLoginAt = new Date();
  await user.save();

  setAuthCookie(res, signToken(user));
  ok(res, await buildSession(user));
}

export async function logout(req, res) {
  // Revoke this session's token so a copied or stolen cookie stops working too
  const payload = tryVerifyToken(readToken(req));
  if (payload && !payload.purpose) await revokeToken(payload);
  clearAuthCookie(res);
  ok(res, { loggedOut: true });
}

export async function me(req, res) {
  ok(res, await buildSession(req.user));
}

/** Short-lived token for the Socket.IO handshake (null for guests). */
export function socketToken(req, res) {
  ok(res, {
    token: req.user ? signToken(req.user, { expiresIn: '2h', purpose: 'socket', sid: req.auth?.jti }) : null,
  });
}

/**
 * POST /auth/password — change the password. The current one is checked first; every other
 * signed-in device is signed out (sessions signed before the change stop working, see
 * User#issuedBeforePasswordChange), and this one gets a fresh session so it stays signed in.
 */
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Validation failed', [
      { field: 'currentPassword', in: 'body', message: 'That isn’t your current password' },
    ]);
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  await user.save();

  if (req.auth?.jti) await revokeToken(req.auth);
  setAuthCookie(res, signToken(user));
  ok(res, await buildSession(user));
}
