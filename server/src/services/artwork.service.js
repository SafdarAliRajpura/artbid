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
 * Adds what a list needs to know about each work's auctions:
 * - `auctionStatus` ('scheduled' or 'live') on in-auction works, so lots not open yet read "Upcoming";
 * - `hasAuctionHistory` on available works that were auctioned before (they can no longer be deleted).
 */
export async function withAuctionInfo(items) {
  const inAuction = items.filter((a) => a.status === ARTWORK_STATUS.IN_AUCTION).map((a) => a._id);
  const available = items.filter((a) => a.status === ARTWORK_STATUS.AVAILABLE).map((a) => a._id);
  if (!inAuction.length && !available.length) return items;

  const [open, auctioned] = await Promise.all([
    inAuction.length
      ? Auction.find({ artwork: { $in: inAuction }, status: { $in: [AUCTION_STATUS.SCHEDULED, AUCTION_STATUS.LIVE] } })
          .select('artwork status')
          .lean()
      : [],
    available.length ? Auction.distinct('artwork', { artwork: { $in: available } }) : [],
  ]);
  const statusOf = new Map(open.map((a) => [String(a.artwork), a.status]));
  const hadAuction = new Set(auctioned.map(String));

  return items.map((doc) => {
    const id = String(doc._id);
    if (statusOf.has(id)) return { ...doc.toJSON(), auctionStatus: statusOf.get(id) };
    if (hadAuction.has(id)) return { ...doc.toJSON(), hasAuctionHistory: true };
    return doc;
  });
}

export async function findArtworksPage(filter, { sort = 'newest', page = 1, limit = 12 }) {
  const [items, total] = await Promise.all([
    Artwork.find(filter)
      .select('-process') // only the artwork's own page shows how it came together
      .sort(ARTWORK_SORTS[sort] ?? ARTWORK_SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('profile', PROFILE_PUBLIC_FIELDS),
    Artwork.countDocuments(filter),
  ]);

  return { items: await withAuctionInfo(items), meta: paginate({ page, limit, total }) };
}
