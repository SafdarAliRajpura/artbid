import mongoose from 'mongoose';
import { MEDIUMS, ARTWORK_STATUS, LIMITS } from '../config/constants.js';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

const imageSchema = new Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' }, // Cloudinary id or local filename (Part 5)
    width: { type: Number, min: 1 },
    height: { type: Number, min: 1 },
    // Dominant colour (#rrggbb), computed at upload: lets pages glow in the artwork's own colour
    color: { type: String, match: /^#[0-9a-f]{6}$/i },
  },
  { _id: false }
);

const dimensionsSchema = new Schema(
  {
    width: { type: Number, min: 1 },
    height: { type: Number, min: 1 },
    unit: { type: String, enum: ['px', 'cm', 'in'], default: 'px' },
  },
  { _id: false }
);

const artworkSchema = new Schema(
  {
    artist: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    profile: { type: Schema.Types.ObjectId, ref: 'ArtistProfile', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    medium: { type: String, enum: MEDIUMS, required: true, index: true },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
      default: [],
      validate: { validator: (arr) => arr.length <= LIMITS.MAX_TAGS, message: `Up to ${LIMITS.MAX_TAGS} tags` },
    },
    year: { type: Number, min: 1900, max: 2100 },
    dimensions: { type: dimensionsSchema, default: undefined },
    images: {
      type: [imageSchema],
      validate: {
        validator: (arr) => arr.length >= 1 && arr.length <= LIMITS.MAX_IMAGES,
        message: `An artwork needs between 1 and ${LIMITS.MAX_IMAGES} images`,
      },
    },
    status: {
      type: String,
      enum: Object.values(ARTWORK_STATUS),
      default: ARTWORK_STATUS.AVAILABLE,
      index: true,
    },
    // Hidden by an admin: gone from every public page; the artist still sees it, with the reason
    hidden: { type: Boolean, default: false, index: true },
    hiddenReason: { type: String, trim: true, maxlength: 300, default: '' },
    hiddenAt: { type: Date, default: null },
  },
  { timestamps: true }
);

artworkSchema.plugin(toJSONPlugin);

artworkSchema.index(
  { title: 'text', tags: 'text', description: 'text' },
  { name: 'artwork_text', weights: { title: 5, tags: 3, description: 1 } }
);
artworkSchema.index({ profile: 1, createdAt: -1 });

artworkSchema.virtual('coverImage').get(function coverImage() {
  return this.images?.[0] ?? null;
});

export const Artwork = mongoose.models.Artwork || mongoose.model('Artwork', artworkSchema);
