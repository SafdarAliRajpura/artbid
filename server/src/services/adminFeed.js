import { EventEmitter } from 'node:events';
import { Artwork } from '../models/index.js';
import { formatRupees } from '../utils/money.js';
import { auctionEvents, AUCTION_EVENTS } from './auctionEvents.js';

/**
 * The admin dashboard's live feed. Services publish what happened (a bid, a sign-up, a payment,
 * a contact message, an admin action); the socket layer relays it to signed-in admins only.
 *
 * An activity: { type, title, detail, amount?, link?, at }. Text is ready to show, and never
 * carries an email address or anything else private.
 */
export const adminFeed = new EventEmitter();
adminFeed.setMaxListeners(20);

export const ACTIVITY = Object.freeze({
  BID: 'bid',
  SIGNUP: 'signup',
  PAYMENT: 'payment',
  REFUND: 'refund',
  MESSAGE: 'message',
  STARTED: 'auction_started',
  ENDED: 'auction_ended',
  CANCELLED: 'auction_cancelled',
  ADMIN: 'admin',
});

/** Never throws: the feed is a nice-to-have and must not break the action that triggered it. */
export function publishActivity(item) {
  try {
    adminFeed.emit('activity', { at: new Date().toISOString(), ...item });
  } catch (err) {
    console.error('✖ Admin feed failed:', err.message);
  }
}

/** Auction changes for the Live floor (price, bids, clock, status). */
export function publishAuction(auction) {
  try {
    adminFeed.emit('auction', {
      auctionId: String(auction._id),
      status: auction.status,
      currentPrice: auction.currentPrice,
      bidCount: auction.bidCount,
      endTime: auction.endTime,
    });
  } catch (err) {
    console.error('✖ Admin feed failed:', err.message);
  }
}

const titleCache = new Map();
async function titleOf(auction) {
  const id = String(auction.artwork?._id ?? auction.artwork);
  if (auction.artwork?.title) return auction.artwork.title;
  if (!titleCache.has(id)) {
    const artwork = await Artwork.findById(id).select('title').lean();
    if (titleCache.size > 500) titleCache.clear();
    titleCache.set(id, artwork?.title ?? 'an artwork');
  }
  return titleCache.get(id);
}

let registered = false;

/** Turns auction-engine events into feed items. Call once at start-up. */
export function registerAdminFeed() {
  if (registered) return;
  registered = true;

  const safely = (fn) => (payload) =>
    Promise.resolve()
      .then(() => fn(payload))
      .catch((err) => console.error('✖ Admin feed listener failed:', err.message));

  auctionEvents.on(
    AUCTION_EVENTS.BID_PLACED,
    safely(async ({ auction, bid, bidder }) => {
      publishAuction(auction);
      publishActivity({
        type: ACTIVITY.BID,
        title: `${bidder?.name ?? 'A collector'} bid ${formatRupees(bid.amount)}`,
        detail: `on "${await titleOf(auction)}"`,
        amount: bid.amount,
        link: `/auctions/${auction._id}`,
        auctionId: String(auction._id),
        // admins only: lets the constellation draw the bid from the right star
        bidderId: bidder?._id ? String(bidder._id) : undefined,
        bidderName: bidder?.name,
      });
    })
  );

  auctionEvents.on(
    AUCTION_EVENTS.EXTENDED,
    safely(({ auction }) => publishAuction(auction))
  );

  auctionEvents.on(
    AUCTION_EVENTS.STARTED,
    safely(async ({ auction }) => {
      publishAuction(auction);
      publishActivity({
        type: ACTIVITY.STARTED,
        title: 'An auction went live',
        detail: `"${await titleOf(auction)}" from ${formatRupees(auction.startingPrice)}`,
        link: `/auctions/${auction._id}`,
        auctionId: String(auction._id),
      });
    })
  );

  auctionEvents.on(
    AUCTION_EVENTS.ENDED,
    safely(async ({ auction }) => {
      publishAuction(auction);
      const sold = Boolean(auction.winner);
      publishActivity({
        type: ACTIVITY.ENDED,
        title: sold ? `Sold for ${formatRupees(auction.currentPrice)}` : 'Ended without a sale',
        detail: `"${await titleOf(auction)}"`,
        amount: sold ? auction.currentPrice : undefined,
        link: `/auctions/${auction._id}`,
        auctionId: String(auction._id),
      });
    })
  );

  auctionEvents.on(
    AUCTION_EVENTS.CANCELLED,
    safely(async ({ auction }) => {
      publishAuction(auction);
      publishActivity({
        type: ACTIVITY.CANCELLED,
        title: auction.cancelledBy === 'admin' ? 'An admin cancelled an auction' : 'An artist cancelled an auction',
        detail: `"${await titleOf(auction)}"`,
        link: `/auctions/${auction._id}`,
        auctionId: String(auction._id),
      });
    })
  );
}
