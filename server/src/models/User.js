import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../config/constants.js';
import { toJSONPlugin } from './plugins/toJSON.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.BIDDER, index: true },
    avatarUrl: { type: String, default: '' },
    // a collector's or admin's own uploaded picture (an artist's lives on their profile)
    avatarPublicId: { type: String, default: '', select: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
    // sessions signed before this moment stop working (see issuedBeforePasswordChange)
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.plugin(toJSONPlugin);

/** Cost 12 for new hashes (existing cost-10 hashes keep verifying). Tests use a cheaper cost. */
const BCRYPT_COST = process.env.NODE_ENV === 'test' ? 4 : 12;

userSchema.statics.hashPassword = function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_COST);
};

/** Requires the document to be loaded with .select('+passwordHash'). */
userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

/**
 * True for a session token signed before the password last changed: changing the password signs
 * every other device out. `iat` is in whole seconds, so the change's own second still counts as
 * after it (the new session is signed in that same second).
 */
userSchema.methods.issuedBeforePasswordChange = function issuedBeforePasswordChange(iat) {
  if (!this.passwordChangedAt || typeof iat !== 'number') return false;
  return iat < Math.floor(this.passwordChangedAt.getTime() / 1000);
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
