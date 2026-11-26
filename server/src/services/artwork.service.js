import { Artwork } from '../models/index.js';
import { paginate } from '../utils/respond.js';

export const PROFILE_PUBLIC_FIELDS = 'displayName slug avatarUrl isVerified';

const ARTWORK_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  title: { title: 1, _id: 1 },
};

export async function findArtworksPage(filter, { sort = 'newest', page = 1, limit = 12 }) {
  const [items, total] = await Promise.all([
    Artwork.find(filter)
      .sort(ARTWORK_SORTS[sort] ?? ARTWORK_SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('profile', PROFILE_PUBLIC_FIELDS),
    Artwork.countDocuments(filter),
  ]);

  return { items, meta: paginate({ page, limit, total }) };
}
