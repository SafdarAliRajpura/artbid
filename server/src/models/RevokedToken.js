import mongoose from 'mongoose';

/**
 * Deny-list of signed-out session tokens (by JWT id). JWTs are stateless, so without this a
 * token stays valid until it expires even after "Sign out". Entries delete themselves via a
 * TTL index once the token would have expired anyway, so the collection stays tiny.
 */
const revokedTokenSchema = new mongoose.Schema(
  {
    jti: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false }
);

revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RevokedToken = mongoose.models.RevokedToken || mongoose.model('RevokedToken', revokedTokenSchema);

export async function revokeToken(payload) {
  if (!payload?.jti || !payload.exp) return;
  await RevokedToken.updateOne(
    { jti: payload.jti },
    { $setOnInsert: { jti: payload.jti, expiresAt: new Date(payload.exp * 1000) } },
    { upsert: true }
  );
}

export const isRevoked = async (jti) => Boolean(jti && (await RevokedToken.exists({ jti })));
