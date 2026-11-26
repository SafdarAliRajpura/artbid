import { Auction, Bid } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginate } from '../utils/respond.js';
import { placeBid } from '../services/auction.service.js';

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
      .populate('bidder', 'name avatarUrl'),
    Bid.countDocuments({ auction: id }),
  ]);

  ok(res, items, paginate({ page, limit, total }));
}

export async function placeBidController(req, res) {
  const { bid, auction, extended } = await placeBid(req.user, req.valid.params.id, req.valid.body.amount);
  await bid.populate('bidder', 'name avatarUrl');

  created(res, {
    bid,
    auction: {
      id: auction.id,
      status: auction.status,
      currentPrice: auction.currentPrice,
      nextMinBid: auction.nextMinBid,
      bidCount: auction.bidCount,
      endTime: auction.endTime,
      highestBidder: { id: String(req.user._id), name: req.user.name },
      extended,
    },
  });
}
