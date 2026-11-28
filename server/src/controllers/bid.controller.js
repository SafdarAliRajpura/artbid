import { Auction, Bid } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginate } from '../utils/respond.js';
import { placeBid } from '../services/auction.service.js';
import { BIDDER_PUBLIC_FIELDS, bidderAlias, publicBidder } from '../utils/bidderAlias.js';

/** A bid as the public sees it: amount, time and the bidder's display name (never email or account id). */
const publicBid = (bid, auctionId) => ({ ...bid.toJSON(), bidder: publicBidder(auctionId, bid.bidder) });

export async function listBids(req, res) {
  const { id } = req.valid.params;
  const { page, limit } = req.valid.query;

  const exists = await Auction.exists({ _id: id });
  if (!exists) throw ApiError.notFound('Auction not found');

  const [items, total] = await Promise.all([
    Bid.find({ auction: id })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('bidder', BIDDER_PUBLIC_FIELDS),
    Bid.countDocuments({ auction: id }),
  ]);

  ok(
    res,
    items.map((bid) => publicBid(bid, id)),
    { ...paginate({ page, limit, total }), viewerBidderId: req.user ? bidderAlias(id, req.user._id) : null }
  );
}

export async function placeBidController(req, res) {
  const { bid, auction, extended } = await placeBid(req.user, req.valid.params.id, req.valid.body.amount);

  created(res, {
    bid: publicBid(bid, auction.id),
    auction: {
      id: auction.id,
      status: auction.status,
      currentPrice: auction.currentPrice,
      nextMinBid: auction.nextMinBid,
      bidCount: auction.bidCount,
      endTime: auction.endTime,
      highestBidder: publicBidder(auction.id, req.user),
      viewerBidderId: bidderAlias(auction.id, req.user._id),
      extended,
    },
  });
}
