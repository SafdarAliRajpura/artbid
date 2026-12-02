import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

export const MAX_PINNED_ARTWORKS = 8;

const announcementSchema = new Schema(
  {
    key: { type: String, required: true }, // a new key for every new announcement, so visitors see it again
    text: { type: String, required: true, trim: true, maxlength: 160 },
    link: { type: String, trim: true, maxlength: 300, default: '' },
    linkLabel: { type: String, trim: true, maxlength: 40, default: '' },
    tone: { type: String, enum: ['info', 'celebrate', 'warning'], default: 'info' },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    postedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * Site-wide choices an admin makes: the announcement banner and the homepage curation
 * (featured lot, artist of the week, pinned works). One document, key 'site'.
 */
const siteSettingsSchema = new Schema(
  {
    key: { type: String, default: 'site', unique: true },
    announcement: { type: announcementSchema, default: null },
    featuredAuction: { type: Schema.Types.ObjectId, ref: 'Auction', default: null },
    spotlightProfile: { type: Schema.Types.ObjectId, ref: 'ArtistProfile', default: null },
    pinnedArtworks: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Artwork' }],
      default: [],
      validate: {
        validator: (arr) => arr.length <= MAX_PINNED_ARTWORKS,
        message: `Up to ${MAX_PINNED_ARTWORKS} pinned artworks`,
      },
    },
  },
  { timestamps: true }
);

siteSettingsSchema.plugin(toJSONPlugin);

export const SiteSettings = mongoose.models.SiteSettings || mongoose.model('SiteSettings', siteSettingsSchema);

/** The settings document, created on first use. */
export const siteSettings = () =>
  SiteSettings.findOneAndUpdate({ key: 'site' }, { $setOnInsert: { key: 'site' } }, { upsert: true, new: true });
