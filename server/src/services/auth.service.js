import { ArtistProfile } from '../models/index.js';
import { ROLES } from '../config/constants.js';

/** Shape returned by register, login, me and PATCH /users/me. */
export async function buildSession(user) {
  const artistProfile =
    user.role === ROLES.ARTIST
      ? await ArtistProfile.findOne({ user: user._id }).select('displayName slug avatarUrl isVerified')
      : null;

  return { user, artistProfile };
}
