import { Bid, Payment } from '../models/index.js';

/**
 * Aggregation stages for paid auctions that add `net`: the winning price (rupees) minus whatever
 * has been refunded in part. A full refund already turns the auction's paymentStatus to refunded,
 * so those lots aren't counted as sales at all; a partial refund leaves it paid, hence this.
 * Use with `{ $sum: '$net' }` wherever sales are added up.
 */
export const netSaleStages = () => [
  {
    $lookup: {
      from: Payment.collection.name,
      localField: '_id',
      foreignField: 'auction',
      as: '_refunded',
      pipeline: [{ $match: { duplicate: false, amountRefunded: { $gt: 0 } } }, { $project: { _id: 0, amountRefunded: 1 } }],
    },
  },
  { $addFields: { net: { $subtract: ['$currentPrice', { $divide: [{ $sum: '$_refunded.amountRefunded' }, 100] }] } } },
  { $project: { _refunded: 0 } },
];

/**
 * The bidder the lot would pass to if the winner doesn't pay: the highest bid from someone who
 * isn't the winner, hasn't been passed over before and whose account is still active. The admin
 * panel shows this name and passToRunnerUp acts on it, so both use this one rule.
 */
export async function findRunnerUp(auction) {
  const idOf = (ref) => String(ref?._id ?? ref ?? '');
  const skip = new Set([idOf(auction.winner), ...(auction.passedOver ?? []).map(idOf)]);
  const bids = await Bid.find({ auction: auction._id }).sort({ amount: -1 }).populate('bidder', 'name email isActive').lean();
  return bids.find((b) => b.bidder?.isActive && !skip.has(String(b.bidder._id))) ?? null;
}
