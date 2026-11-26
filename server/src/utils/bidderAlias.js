import { createHmac } from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Public bidder identity. Auction houses don't reveal who is bidding, so public payloads
 * never carry a bidder's name, avatar or user id. Each bidder instead gets a pseudonym that
 * is stable within one auction (so the feed reads "Bidder 7F3A raised to …") but different
 * in every auction, so nobody can follow a collector's bidding across the site.
 */

const idOf = (value) => (value?._id ?? value)?.toString();

/** Opaque, per-auction bidder id, e.g. "b_7f3a91c2d04e". */
export function bidderAlias(auctionId, userId) {
  const auction = idOf(auctionId);
  const user = idOf(userId);
  if (!auction || !user) return null;
  const digest = createHmac('sha256', env.jwtSecret).update(`bidder:${auction}:${user}`).digest('hex');
  return `b_${digest.slice(0, 12)}`;
}

/** { id, name, avatarUrl } with no personal data, or null when there is no bidder. */
export function publicBidder(auctionId, user) {
  const id = bidderAlias(auctionId, user);
  if (!id) return null;
  return { id, name: `Bidder ${id.slice(2, 6).toUpperCase()}`, avatarUrl: '' };
}

/**
 * Plain-object auction with bidder identities replaced by per-auction pseudonyms.
 * `viewer` lets a signed-in collector recognise their own pseudonym ("You are leading").
 */
export function publicAuction(auction, viewer = null) {
  const json = typeof auction.toJSON === 'function' ? auction.toJSON() : { ...auction };
  const auctionId = json.id ?? idOf(auction);
  return {
    ...json,
    highestBidder: publicBidder(auctionId, auction.highestBidder),
    winner: publicBidder(auctionId, auction.winner),
    viewerBidderId: viewer ? bidderAlias(auctionId, viewer) : null,
  };
}
