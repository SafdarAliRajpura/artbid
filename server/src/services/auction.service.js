import mongoose from 'mongoose';
import { Artwork, ArtistProfile, Auction, Bid } from '../models/index.js';
import { ARTWORK_STATUS, AUCTION_STATUS, LIMITS } from '../config/constants.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { AUCTION_EVENTS, emitAuctionEvent } from './auctionEvents.js';

const { SCHEDULED, LIVE, ENDED, CANCELLED } = AUCTION_STATUS;
const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

export const nextMinBidOf = (auction) =>
  auction.bidCount > 0 ? auction.currentPrice + auction.minIncrement : auction.startingPrice;

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

export async function createAuction(user, { artworkId, startingPrice, minIncrement, startTime, endTime }) {
  const profile = await ArtistProfile.findOne({ user: user._id }).select('_id');
  if (!profile) throw ApiError.badRequest('Create your artist profile before starting an auction');

  // Atomically reserve the artwork so it can never be in two auctions at once
  const artwork = await Artwork.findOneAndUpdate(
    { _id: artworkId, artist: user._id, status: ARTWORK_STATUS.AVAILABLE, hidden: { $ne: true } },
    { $set: { status: ARTWORK_STATUS.IN_AUCTION } },
    { new: true }
  );

  if (!artwork) {
    const existing = await Artwork.findById(artworkId).select('artist status hidden');
    if (!existing) throw ApiError.notFound('Artwork not found');
    if (!existing.artist.equals(user._id)) throw ApiError.forbidden('You can only auction your own artworks');
    const message = existing.hidden
      ? 'ArtBid has hidden this artwork, so it cannot be auctioned. Contact us if you think this is a mistake.'
      : existing.status === ARTWORK_STATUS.SOLD
        ? 'This artwork has already been sold'
        : 'This artwork is already in an auction';
    throw ApiError.conflict(message, [{ field: 'artworkId', in: 'body', message }]);
  }

  const now = new Date();
  const startsNow = startTime <= now;

  try {
    const auction = await Auction.create({
      artwork: artwork._id,
      artist: user._id,
      profile: profile._id,
      startingPrice,
      minIncrement: minIncrement ?? LIMITS.DEFAULT_MIN_INCREMENT,
      startTime: startsNow ? now : startTime,
      endTime,
      status: startsNow ? LIVE : SCHEDULED,
    });

    emitAuctionEvent(AUCTION_EVENTS.CREATED, { auction });
    if (startsNow) emitAuctionEvent(AUCTION_EVENTS.STARTED, { auction });
    return auction;
  } catch (err) {
    // Release the artwork if the auction could not be created
    await Artwork.updateOne(
      { _id: artwork._id, status: ARTWORK_STATUS.IN_AUCTION },
      { $set: { status: ARTWORK_STATUS.AVAILABLE } }
    );
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Cancel (owner, before it starts)                                    */
/* ------------------------------------------------------------------ */

export async function cancelAuction(user, auctionId) {
  const now = new Date();
  const auction = await Auction.findOneAndUpdate(
    { _id: auctionId, artist: user._id, status: SCHEDULED, startTime: { $gt: now } },
    { $set: { status: CANCELLED, endedAt: now, cancelledBy: 'artist' } },
    { new: true }
  );

  if (!auction) {
    const existing = await Auction.findById(auctionId).select('artist');
    if (!existing) throw ApiError.notFound('Auction not found');
    if (!existing.artist.equals(user._id)) throw ApiError.forbidden('You can only cancel your own auctions');
    throw ApiError.conflict("Only auctions that haven't started yet can be cancelled");
  }

  await Artwork.updateOne(
    { _id: auction.artwork, status: ARTWORK_STATUS.IN_AUCTION },
    { $set: { status: ARTWORK_STATUS.AVAILABLE } }
  );

  emitAuctionEvent(AUCTION_EVENTS.CANCELLED, { auction });
  return auction;
}

/* ------------------------------------------------------------------ */
/* Bid                                                                 */
/* ------------------------------------------------------------------ */

function assertBiddable(auction, user, now) {
  if (auction.status === CANCELLED) throw ApiError.conflict('This auction was cancelled');
  if (auction.status === ENDED || now >= auction.endTime) throw ApiError.conflict('This auction has ended');
  if (now < auction.startTime) throw ApiError.conflict("This auction hasn't opened yet");
  if (auction.artist.equals(user._id)) throw ApiError.forbidden("You can't bid on your own auction");
  if (auction.highestBidder?.equals(user._id)) throw ApiError.conflict("You're already the highest bidder");
}

/** Explains why the atomic update didn't apply, using fresh data. */
async function raceConflict(auctionId, user) {
  const fresh = await Auction.findById(auctionId).select(
    'status startTime endTime bidCount currentPrice minIncrement startingPrice highestBidder'
  );
  if (!fresh) return ApiError.notFound('Auction not found');

  const now = new Date();
  if (fresh.status === CANCELLED) return ApiError.conflict('This auction was cancelled');
  if (fresh.status === ENDED || now >= fresh.endTime) return ApiError.conflict('This auction has just ended');
  if (fresh.highestBidder?.equals(user._id)) return ApiError.conflict("You're already the highest bidder");

  const minimum = rupees(nextMinBidOf(fresh));
  return ApiError.conflict(`Someone placed a higher bid a moment ago. The minimum is now ${minimum}`, [
    { field: 'amount', in: 'body', message: `Minimum bid is now ${minimum}` },
  ]);
}

export async function placeBid(user, auctionId, amount) {
  const now = new Date();

  const auction = await Auction.findById(auctionId);
  if (!auction) throw ApiError.notFound('Auction not found');
  assertBiddable(auction, user, now);

  const minimum = nextMinBidOf(auction);
  if (amount < minimum) {
    throw ApiError.badRequest(`Bid must be at least ${rupees(minimum)}`, [
      { field: 'amount', in: 'body', message: `Minimum bid is ${rupees(minimum)}` },
    ]);
  }

  // 1) Record the bid. The unique (auction, amount) index rejects identical simultaneous bids.
  const bidId = new mongoose.Types.ObjectId();
  let bid;
  try {
    bid = await Bid.create({ _id: bidId, auction: auction._id, bidder: user._id, amount });
  } catch (err) {
    if (err?.code === 11000) throw await raceConflict(auctionId, user);
    throw err;
  }

  // 2) Apply it atomically — only if it is STILL the best valid bid (checked on the DB clock).
  const before = await Auction.findOneAndUpdate(
    {
      _id: auction._id,
      status: { $in: [SCHEDULED, LIVE] },
      highestBidder: { $ne: user._id },
      $expr: {
        $and: [
          { $lte: ['$startTime', '$$NOW'] },
          { $gt: ['$endTime', '$$NOW'] },
          {
            $gte: [
              amount,
              { $cond: [{ $gt: ['$bidCount', 0] }, { $add: ['$currentPrice', '$minIncrement'] }, '$startingPrice'] },
            ],
          },
        ],
      },
    },
    {
      $set: { currentPrice: amount, highestBid: bidId, highestBidder: user._id, status: LIVE },
      $inc: { bidCount: 1 },
    },
    { new: false } // returns the state just BEFORE this bid → tells us who was outbid
  );

  if (!before) {
    await Bid.deleteOne({ _id: bidId }); // lost the race — remove the orphaned bid
    throw await raceConflict(auctionId, user);
  }

  const previousBidderId = before.highestBidder ?? null;
  const wasScheduled = before.status === SCHEDULED;

  // Turn the "before" snapshot into the "after" state (in memory only)
  const live = before;
  live.currentPrice = amount;
  live.highestBid = bidId;
  live.highestBidder = user._id;
  live.bidCount += 1;
  live.status = LIVE;

  // 3) Anti-sniping: a late bid pushes the end time to now + window. $max makes this concurrency-safe.
  let extended = false;
  if (env.antiSnipeSeconds > 0) {
    const windowMs = env.antiSnipeSeconds * 1000;
    if (live.endTime.getTime() - Date.now() < windowMs) {
      const newEnd = new Date(Date.now() + windowMs);
      const result = await Auction.updateOne(
        { _id: live._id, status: LIVE, endTime: { $lt: newEnd } },
        { $max: { endTime: newEnd } }
      );
      if (result.modifiedCount) {
        live.endTime = newEnd;
        extended = true;
      }
    }
  }

  if (wasScheduled) emitAuctionEvent(AUCTION_EVENTS.STARTED, { auction: live });
  emitAuctionEvent(AUCTION_EVENTS.BID_PLACED, { auction: live, bid, bidder: user, previousBidderId });
  if (extended) emitAuctionEvent(AUCTION_EVENTS.EXTENDED, { auction: live });

  return { bid, auction: live, extended, previousBidderId };
}
