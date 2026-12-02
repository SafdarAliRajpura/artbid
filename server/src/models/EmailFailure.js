import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

/** An email that couldn't be sent (shown on the admin Health page). Kept for 30 days. */
const emailFailureSchema = new Schema(
  {
    to: { type: String, default: '' },
    subject: { type: String, default: '' },
    error: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

emailFailureSchema.plugin(toJSONPlugin);
emailFailureSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });

export const EmailFailure = mongoose.models.EmailFailure || mongoose.model('EmailFailure', emailFailureSchema);
