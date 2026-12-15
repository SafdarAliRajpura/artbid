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

// A step on the way to the finished piece (sketch, underpainting, work in progress) with the
// artist's note. Stages keep their _id so they can be edited, reordered and removed one by one.
const processStageSchema = new Schema({
  url: { type: String, required: true },
  publicId: { type: String, default: '' },
  width: { type: Number, min: 1 },
  height: { type: Number, min: 1 },
  color: { type: String, match: /^#[0-9a-f]{6}$/i },
  label: { type: String, trim: true, maxlength: 40, default: '' },
  note: { type: String, trim: true, maxlength: 280, default: '' },
});
processStageSchema.plugin(toJSONPlugin);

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
    year: { type: Number, min: 1000, max: 2100 },
    dimensions: { type: dimensionsSchema, default: undefined },
    images: {
      type: [imageSchema],
      validate: {
        validator: (arr) => arr.length >= 1 && arr.length <= LIMITS.MAX_IMAGES,
        message: `An artwork needs between 1 and ${LIMITS.MAX_IMAGES} images`,
      },
    },
    // the cover image's main colours, most covered first (Colour Match); worked out at upload, or
    // in the background for older works, so "missing" means not done yet
    palette: {
      type: [
        {
          _id: false,
          hex: { type: String, match: /^#[0-9a-f]{6}$/i, required: true },
          weight: { type: Number, min: 0, max: 1, required: true },
        },
      ],
      default: undefined,
    },
    // earliest first; the finished piece (the cover image) always comes after the last stage
    process: {
      type: [processStageSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= LIMITS.MAX_PROCESS_STAGES,
        message: `Up to ${LIMITS.MAX_PROCESS_STAGES} process stages`,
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
    // the AI curator's note (written once, then kept); left out of queries unless asked for
    curatorNote: {
      type: new Schema(
        {
          text: { type: String, trim: true, maxlength: 1200 },
          mood: { type: String, trim: true, maxlength: 60 },
          palette: {
            type: [{ _id: false, name: { type: String, maxlength: 30 }, hex: { type: String, match: /^#[0-9a-f]{6}$/i } }],
            default: [],
          },
          keywords: { type: [{ type: String, lowercase: true, trim: true, maxlength: 30 }], default: [] },
          model: { type: String, default: '' },
          generatedAt: { type: Date, default: Date.now },
        },
        { _id: false }
      ),
      default: undefined,
      select: false,
    },
    // the description and curator's note in other languages, made once each by the AI and kept;
    // `source` fingerprints the English they came from, so an edited description is translated again
    translations: {
      type: [
        {
          _id: false,
          lang: { type: String, required: true, maxlength: 5 },
          description: { type: String, default: '', maxlength: 6000 },
          note: { type: String, default: '', maxlength: 3000 },
          mood: { type: String, default: '', maxlength: 120 },
          source: { type: String, required: true },
          generatedAt: { type: Date, default: Date.now },
        },
      ],
      default: undefined,
      select: false,
    },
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
