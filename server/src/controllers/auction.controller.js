import { Auction } from '../models/index.js';
import { AUCTION_STATUS, ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginate } from '../utils/respond.js';
import { PROFILE_PUBLIC_FIELDS } from '../services/artwork.service.js';
import { createAuction, cancelAuction } from '../services/auction.service.js';
import { syncAuction } from '../services/auctionLifecycle.js';
import { BIDDER_PUBLIC_FIELDS, publicAuction } from '../utils/bidderAlias.js';

const AUCTION_SORTS = {
  newest: { createdAt: -1 },
  ending_soon: { endTime: 1 },
  starting_soon: { startTime: 1 },
  recently_ended: { endTime: -1 },
  price_high: { currentPrice: -1 },
  price_low: { currentPrice: 1 },
  most_bids: { bidCount: -1 },
};

export async function listAuctions(req, res) {
  const { status, artist, sort, page, limit } = req.valid.query;

  const filter = { status: status ? { $in: status } : { $ne: AUCTION_STATUS.CANCELLED } };
  if (artist) filter.artist = artist;
  // lots whose artwork an admin hid: only their artist (and admins) still see them
  const own = req.user && (req.user.role === ROLES.ADMIN || (artist && String(req.user._id) === String(artist)));
  if (!own) filter.artworkHidden = { $ne: true };

  const [items, total] = await Promise.all([
    Auction.find(filter)
      .sort({ ...AUCTION_SORTS[sort], _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('artwork', 'title medium images')
      .populate('profile', PROFILE_PUBLIC_FIELDS)
      .populate('highestBidder winner', BIDDER_PUBLIC_FIELDS),
    Auction.countDocuments(filter),
  ]);

  ok(
    res,
    items.map((auction) => publicAuction(auction)),
    { ...paginate({ page, limit, total }), serverTime: new Date().toISOString() }
  );
}

export async function getAuction(req, res) {
  await syncAuction(req.valid.params.id);

  const auction = await Auction.findById(req.valid.params.id)
    .populate('artwork', 'title description medium tags year dimensions images status')
    .populate('profile', PROFILE_PUBLIC_FIELDS)
    .populate('highestBidder winner', BIDDER_PUBLIC_FIELDS);

  if (!auction) throw ApiError.notFound('Auction not found');
  if (auction.artworkHidden) {
    const viewer = req.user;
    const involved =
      viewer &&
      (viewer.role === ROLES.ADMIN || String(viewer._id) === String(auction.artist) || String(viewer._id) === String(auction.winner?._id ?? auction.winner));
    if (!involved) throw ApiError.notFound('Auction not found');
  }

  ok(res, publicAuction(auction, req.user?._id), { serverTime: new Date().toISOString() });
}

export async function createAuctionController(req, res) {
  const auction = await createAuction(req.user, req.valid.body);
  await auction.populate([
    { path: 'artwork', select: 'title medium images' },
    { path: 'profile', select: PROFILE_PUBLIC_FIELDS },
  ]);
  created(res, auction);
}

export async function cancelAuctionController(req, res) {
  ok(res, await cancelAuction(req.user, req.valid.params.id));
}
