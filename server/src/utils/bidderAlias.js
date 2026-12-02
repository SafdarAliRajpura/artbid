import { createHmac } from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Public bidder identity.
 *
 * Bidders are shown by their real display name (product decision, 2026-11-28). Their email and
 * account id are never sent. Each bidder still gets an opaque id that is stable within one auction
 * and different in every auction: the client uses it to recognise "You" and to match live updates,
 * so real user ids never need to leave the server.
 */

const idOf = (value) => (value?._id ?? value)?.toString();

/** User fields that public payloads may carry for a bidder (populate with these). */
export const BIDDER_PUBLIC_FIELDS = 'name avatarUrl';

/** Opaque, per-auction bidder id, e.g. "b_7f3a91c2d04e". */
export function bidderAlias(auctionId, userId) {
  const auction = idOf(auctionId);
  const user = idOf(userId);
  if (!auction || !user) return null;
  const digest = createHmac('sha256', env.jwtSecret).update(`bidder:${auction}:${user}`).digest('hex');
  return `b_${digest.slice(0, 12)}`;
}

/**
 * { id, name, avatarUrl }, or null when there is no bidder. `user` should be populated with
 * BIDDER_PUBLIC_FIELDS; if only an id is available, the name falls back to "Bidder 7F3A".
 */
export function publicBidder(auctionId, user) {
  const id = bidderAlias(auctionId, user);
  if (!id) return null;
  const name = typeof user?.name === 'string' && user.name ? user.name : `Bidder ${id.slice(2, 6).toUpperCase()}`;
  return { id, name, avatarUrl: typeof user?.avatarUrl === 'string' ? user.avatarUrl : '' };
}

/** True when a bidder reference (id or populated user) is this user. */
export function isSameUser(ref, userId) {
  const a = idOf(ref);
  return Boolean(a && userId && a === String(userId));
}

/**
 * Plain-object auction with bidders reduced to their public identity (name, avatar, per-auction id).
 * `viewer` lets a signed-in collector recognise themselves ("You are leading").
 */
export function publicAuction(auction, viewer = null) {
  const raw = typeof auction.toJSON === 'function' ? auction.toJSON() : { ...auction };
  // the winner's payment is private: only the payment endpoints and the winner's own lists show it
  // eslint-disable-next-line no-unused-vars
  // and an admin's cancellation reason goes only to the people involved, by notification
  const { paymentStatus, paymentDueAt, paidAt, cancelReason, remindersSent, lastReminderAt, autoReminderSent, passedOver, ...json } = raw;
  const auctionId = json.id ?? idOf(auction);
  return {
    ...json,
    highestBidder: publicBidder(auctionId, auction.highestBidder),
    winner: publicBidder(auctionId, auction.winner),
    viewerBidderId: viewer ? bidderAlias(auctionId, viewer) : null,
  };
}
