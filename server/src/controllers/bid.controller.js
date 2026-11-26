import { Auction, Bid } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginate } from '../utils/respond.js';
import { placeBid } from '../services/auction.service.js';
import { bidderAlias, publicBidder } from '../utils/bidderAlias.js';

/** A bid as the public sees it: amount and time, bidder only as a per-auction pseudonym. */
const publicBid = (bid, auctionId) => ({ ...bid.toJSON(), bidder: publicBidder(auctionId, bid.bidder) });

export async function listBids(req, res) {
  const { id } = req.valid.params;
  const { page, limit } = req.valid.query;

  const exists = await Auction.exists({ _id: id });
  if (!exists) throw ApiError.notFound('Auction not found');

  const [items, total] = await Promise.all([
    Bid.find({ auction: id }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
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
      highestBidder: publicBidder(auction.id, req.user._id),
      viewerBidderId: bidderAlias(auction.id, req.user._id),
      extended,
    },
  });
}
