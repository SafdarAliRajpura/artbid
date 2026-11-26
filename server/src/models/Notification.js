import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '../config/constants.js';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: Object.values(NOTIFICATION_TYPES), required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    link: { type: String, default: '' },
    data: { type: Schema.Types.Mixed, default: () => ({}) },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.plugin(toJSONPlugin);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, readAt: 1 });

export const Notification =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
