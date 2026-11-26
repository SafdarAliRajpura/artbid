import mongoose from 'mongoose';
import { MEDIUMS, LIMITS } from '../config/constants.js';
import { slugify, randomSuffix } from '../utils/strings.js';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

const socialLinksSchema = new Schema(
  {
    website: { type: String, default: '' },
    instagram: { type: String, default: '' },
    behance: { type: String, default: '' },
    x: { type: String, default: '' },
  },
  { _id: false }
);

const artistProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    displayName: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    bio: { type: String, trim: true, maxlength: 1000, default: '' },
    location: { type: String, trim: true, maxlength: 80, default: '' },
    avatarUrl: { type: String, default: '' },
    avatarPublicId: { type: String, default: '', select: false },
    coverUrl: { type: String, default: '' },
    coverPublicId: { type: String, default: '', select: false },
    specialties: {
      type: [{ type: String, enum: MEDIUMS }],
      default: [],
      validate: {
        validator: (arr) => arr.length <= LIMITS.MAX_SPECIALTIES,
        message: `Up to ${LIMITS.MAX_SPECIALTIES} specialties`,
      },
    },
    socialLinks: { type: socialLinksSchema, default: () => ({}) },
    isVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

artistProfileSchema.plugin(toJSONPlugin);

artistProfileSchema.pre('validate', function ensureSlug() {
  if (!this.slug && this.displayName) {
    this.slug = `${slugify(this.displayName)}-${randomSuffix()}`;
  }
});

export const ArtistProfile =
  mongoose.models.ArtistProfile || mongoose.model('ArtistProfile', artistProfileSchema);
