import mongoose from 'mongoose';
import { ADMIN_ACTIONS } from '../config/constants.js';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

/** One thing an admin did: who, what, to which record, why. Never edited or deleted. */
const adminActionSchema = new Schema(
  {
    admin: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, enum: Object.values(ADMIN_ACTIONS), required: true },
    targetType: { type: String, enum: ['user', 'auction', 'artwork', 'payment', 'message', 'artist', 'site'], required: true },
    targetId: { type: Schema.Types.ObjectId, default: null },
    summary: { type: String, trim: true, maxlength: 300, required: true },
    reason: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

adminActionSchema.plugin(toJSONPlugin);
adminActionSchema.index({ createdAt: -1 });
adminActionSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export const AdminAction = mongoose.models.AdminAction || mongoose.model('AdminAction', adminActionSchema);
