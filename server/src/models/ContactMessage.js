import mongoose from 'mongoose';
import { CONTACT_TOPICS } from '../config/constants.js';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

/** A message from the contact form. Kept even if emailing it fails, so nothing is lost. */
const contactMessageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    topic: { type: String, enum: Object.keys(CONTACT_TOPICS), required: true },
    reference: { type: String, trim: true, maxlength: 200, default: '' },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ip: { type: String, default: '' },
    status: { type: String, enum: ['new', 'emailed', 'email_failed', 'no_inbox'], default: 'new' },
    // Dealt with by an admin (null = still open)
    handledAt: { type: Date, default: null },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

contactMessageSchema.plugin(toJSONPlugin);
contactMessageSchema.index({ createdAt: -1 });

export const ContactMessage = mongoose.models.ContactMessage || mongoose.model('ContactMessage', contactMessageSchema);
