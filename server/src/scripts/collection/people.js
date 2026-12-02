import { User, ArtistProfile } from '../../models/index.js';
import { ROLES } from '../../config/constants.js';
import { ARTISTS, COLLECTORS } from './catalogue.js';
import { IMAGES, avatarFrom } from './stage.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Makes sure every sample artist (with an up-to-date profile) and collector exists. Existing
 * accounts are reused as they are, password included; only missing ones are created, with
 * `passwordHash`. Returns the artists keyed like ARTISTS, and the collectors with the date each
 * one joined (so nobody bids before they had an account).
 */
export async function ensurePeople({ now, passwordHash }) {
  let created = 0;

  async function ensureUser({ name, email, role, joinedDaysAgo, avatarUrl = '' }) {
    const existing = await User.findOne({ email });
    if (existing) return existing;
    const user = await User.create({ name, email, passwordHash, role, avatarUrl });
    // backdate the sign-up (createdAt is immutable on the document, so write it directly and re-read)
    await User.collection.updateOne({ _id: user._id }, { $set: { createdAt: new Date(now - joinedDaysAgo * DAY) } });
    created += 1;
    return User.findById(user._id);
  }

  const artists = {};
  let order = 0;
  for (const [key, a] of Object.entries(ARTISTS)) {
    const avatarUrl = a.avatar ? avatarFrom(a.avatar) : '';
    const user = await ensureUser({
      name: a.name,
      email: a.email,
      role: ROLES.ARTIST,
      joinedDaysAgo: 90 - order * 3,
      avatarUrl,
    });
    order += 1;
    const fields = {
      displayName: a.name,
      bio: a.bio,
      location: a.location,
      specialties: a.specialties,
      coverUrl: IMAGES[a.cover]?.url ?? '',
      avatarUrl,
      isVerified: !a.unverified,
    };
    let profile = await ArtistProfile.findOne({ user: user._id });
    if (profile) {
      profile.set(fields);
      await profile.save();
    } else {
      const slugTaken = await ArtistProfile.exists({ slug: a.slug });
      profile = await ArtistProfile.create({ ...fields, user: user._id, ...(!slugTaken && { slug: a.slug }) });
    }
    artists[key] = { user, profile };
  }

  const collectors = [];
  for (const c of COLLECTORS) {
    const user = await ensureUser({ ...c, role: ROLES.BIDDER });
    collectors.push({ _id: user._id, joinedAt: user.createdAt });
  }

  return { artists, collectors, created };
}
