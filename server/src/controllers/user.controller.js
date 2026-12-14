import { Auction, Bid } from '../models/index.js';
import { AUCTION_PAYMENT, AUCTION_STATUS } from '../config/constants.js';
import { ok, paginate } from '../utils/respond.js';
import { buildSession } from '../services/auth.service.js';
import { PROFILE_PUBLIC_FIELDS } from '../services/artwork.service.js';
import { BIDDER_PUBLIC_FIELDS, bidderAlias, isSameUser, publicAuction } from '../utils/bidderAlias.js';

const { SCHEDULED, LIVE, ENDED, CANCELLED } = AUCTION_STATUS;

export async function updateMe(req, res) {
  for (const [key, value] of Object.entries(req.valid.body)) {
    if (value !== undefined) req.user[key] = value;
  }
  await req.user.save();
  ok(res, await buildSession(req.user));
}

function stateFor(auction, userId) {
  if (auction.status === ENDED) return isSameUser(auction.winner, userId) ? 'won' : 'lost';
  if (auction.status === CANCELLED) return 'cancelled';
  return isSameUser(auction.highestBidder, userId) ? 'leading' : 'outbid';
}

/** GET /users/me/bids — one row per auction the collector has bid on. */
export async function listMyBids(req, res) {
  const { filter, page, limit } = req.valid.query;
  const userId = req.user._id;

  const FILTERS = {
    active: { 'auction.status': { $in: [SCHEDULED, LIVE] } },
    won: { 'auction.status': ENDED, 'auction.winner': userId },
    lost: {
      $or: [{ 'auction.status': ENDED, 'auction.winner': { $ne: userId } }, { 'auction.status': CANCELLED }],
    },
    all: {},
  };

  const [result] = await Bid.aggregate([
    { $match: { bidder: userId } },
    {
      $group: {
        _id: '$auction',
        myTopBid: { $max: '$amount' },
        myBidCount: { $sum: 1 },
        lastBidAt: { $max: '$createdAt' },
      },
    },
    { $lookup: { from: Auction.collection.name, localField: '_id', foreignField: '_id', as: 'auction' } },
    { $unwind: '$auction' },
    { $match: FILTERS[filter] },
    { $sort: { lastBidAt: -1, _id: -1 } },
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        total: [{ $count: 'count' }],
      },
    },
  ]);

  const rows = result?.items ?? [];
  const total = result?.total[0]?.count ?? 0;

  const auctions = await Auction.find({ _id: { $in: rows.map((r) => r._id) } })
    .populate('artwork', 'title medium images')
    .populate('profile', PROFILE_PUBLIC_FIELDS)
    .populate('highestBidder winner', BIDDER_PUBLIC_FIELDS);
  const byId = new Map(auctions.map((a) => [String(a._id), a]));

  const items = rows
    .map((row) => {
      const auction = byId.get(String(row._id));
      if (!auction) return null;
      return {
        id: String(row._id),
        // Bidders by display name; viewerBidderId lets the client match live updates
        auction: publicAuction(auction, userId),
        myTopBid: row.myTopBid,
        myBidCount: row.myBidCount,
        lastBidAt: row.lastBidAt,
        state: stateFor(auction, userId),
        // only the winner's own row says where their payment stands
        payment:
          stateFor(auction, userId) === 'won'
            ? {
                status: auction.paymentStatus === AUCTION_PAYMENT.NONE ? AUCTION_PAYMENT.AWAITING : auction.paymentStatus,
                dueAt: auction.paymentDueAt,
              }
            : null,
      };
    })
    .filter(Boolean);

  ok(res, items, paginate({ page, limit, total }));
}

/**
 * GET /users/me/bids/summary — where the collector stands across every auction they've joined
 * (the list is paged, so it can't be added up in the browser). Open auctions come with this
 * collector's per-auction bidder id, so the page can keep the summary live from lobby updates.
 */
export async function myBidsSummary(req, res) {
  const userId = req.user._id;
  const auctionIds = await Bid.distinct('auction', { bidder: userId });
  const [open, won] = await Promise.all([
    Auction.find({ _id: { $in: auctionIds }, status: { $in: [SCHEDULED, LIVE] } })
      .select('highestBidder currentPrice')
      .lean(),
    Auction.countDocuments({ _id: { $in: auctionIds }, status: ENDED, winner: userId }),
  ]);
  ok(res, {
    joined: auctionIds.length,
    won,
    open: open.map((a) => ({
      id: String(a._id),
      viewerBidderId: bidderAlias(a._id, userId),
      state: isSameUser(a.highestBidder, userId) ? 'leading' : 'outbid',
      currentPrice: a.currentPrice,
    })),
  });
}
