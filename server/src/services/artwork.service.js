import { Artwork, Auction } from '../models/index.js';
import { ARTWORK_STATUS, AUCTION_STATUS } from '../config/constants.js';
import { paginate } from '../utils/respond.js';

export const PROFILE_PUBLIC_FIELDS = 'displayName slug avatarUrl isVerified';

const ARTWORK_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  title: { title: 1, _id: 1 },
};

/**
 * Tells works on the block apart from works whose auction has not opened yet:
 * each in-auction artwork gets `auctionStatus` ('scheduled' or 'live') from its open auction.
 */
async function withAuctionStatus(items) {
  const ids = items.filter((a) => a.status === ARTWORK_STATUS.IN_AUCTION).map((a) => a._id);
  if (!ids.length) return items;

  const open = await Auction.find({
    artwork: { $in: ids },
    status: { $in: [AUCTION_STATUS.SCHEDULED, AUCTION_STATUS.LIVE] },
  })
    .select('artwork status')
    .lean();
  const byArtwork = new Map(open.map((a) => [String(a.artwork), a.status]));

  return items.map((doc) => {
    const auctionStatus = byArtwork.get(String(doc._id));
    return auctionStatus ? { ...doc.toJSON(), auctionStatus } : doc;
  });
}

export async function findArtworksPage(filter, { sort = 'newest', page = 1, limit = 12 }) {
  const [items, total] = await Promise.all([
    Artwork.find(filter)
      .sort(ARTWORK_SORTS[sort] ?? ARTWORK_SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('profile', PROFILE_PUBLIC_FIELDS),
    Artwork.countDocuments(filter),
  ]);

  return { items: await withAuctionStatus(items), meta: paginate({ page, limit, total }) };
}
