import { Artwork, Auction } from '../models/index.js';
import { ARTWORK_STATUS, AUCTION_PAYMENT, AUCTION_STATUS } from '../config/constants.js';
import { env } from '../config/env.js';
import { sendDueReminders } from './paymentReminders.js';
import { AUCTION_EVENTS, emitAuctionEvent } from './auctionEvents.js';

const { SCHEDULED, LIVE, ENDED } = AUCTION_STATUS;
const BATCH = 50;

/** scheduled → live (only once, even with several server instances). */
async function activateAuction(auctionId) {
  const auction = await Auction.findOneAndUpdate(
    { _id: auctionId, status: SCHEDULED, $expr: { $lte: ['$startTime', '$$NOW'] } },
    { $set: { status: LIVE } },
    { new: true }
  );
  if (auction) emitAuctionEvent(AUCTION_EVENTS.STARTED, { auction });
  return auction;
}

/**
 * live/scheduled → ended. The status flip is atomic and uses the DB clock, so no bid can
 * land after it; the returned document therefore holds the final highest bidder = winner.
 */
export async function closeAuction(auctionId) {
  const auction = await Auction.findOneAndUpdate(
    { _id: auctionId, status: { $in: [SCHEDULED, LIVE] }, $expr: { $lte: ['$endTime', '$$NOW'] } },
    { $set: { status: ENDED, endedAt: new Date() } },
    { new: true }
  );
  if (!auction) return null; // already closed elsewhere, or extended by a late bid

  auction.winner = auction.highestBidder ?? null;
  auction.winningBid = auction.highestBid ?? null;

  // a winner has PAYMENT_WINDOW_HOURS (default 48) to pay
  const payment = auction.winner
    ? { paymentStatus: AUCTION_PAYMENT.AWAITING, paymentDueAt: new Date(Date.now() + env.paymentWindowHours * 3_600_000) }
    : {};
  Object.assign(auction, payment);

  await Promise.all([
    Auction.updateOne(
      { _id: auction._id },
      { $set: { winner: auction.winner, winningBid: auction.winningBid, ...payment } }
    ),
    Artwork.updateOne(
      { _id: auction.artwork },
      { $set: { status: auction.winner ? ARTWORK_STATUS.SOLD : ARTWORK_STATUS.AVAILABLE } }
    ),
  ]);

  emitAuctionEvent(AUCTION_EVENTS.ENDED, { auction });
  return auction;
}

export async function activateDueAuctions(now = new Date()) {
  const due = await Auction.find({ status: SCHEDULED, startTime: { $lte: now } }).select('_id').limit(BATCH);
  let count = 0;
  for (const { _id } of due) if (await activateAuction(_id)) count += 1;
  return count;
}

export async function closeDueAuctions(now = new Date()) {
  const due = await Auction.find({ status: { $in: [SCHEDULED, LIVE] }, endTime: { $lte: now } })
    .select('_id')
    .limit(BATCH);
  let count = 0;
  for (const { _id } of due) if (await closeAuction(_id)) count += 1;
  return count;
}

/** "Check on access": brings one auction's status up to date before it is read. */
export async function syncAuction(auctionId) {
  const now = new Date();
  const auction = await Auction.findById(auctionId).select('status startTime endTime');
  if (!auction || ![SCHEDULED, LIVE].includes(auction.status)) return;
  if (auction.endTime <= now) await closeAuction(auctionId);
  else if (auction.status === SCHEDULED && auction.startTime <= now) await activateAuction(auctionId);
}

/* ---------------- background scheduler ---------------- */

let timer = null;
let running = false;
let lastTickAt = null;

/** When the scheduler last ran (for the admin Health page). */
export const schedulerStatus = () => ({ running: Boolean(timer), lastTickAt, intervalMs: env.auctionTickMs });

export async function runLifecycleTick() {
  if (running) return; // never overlap ticks
  running = true;
  try {
    const started = await activateDueAuctions();
    const ended = await closeDueAuctions();
    if (started || ended) console.log(`⏱ Auctions: ${started} started, ${ended} ended`);
    const reminded = await sendDueReminders();
    if (reminded) console.log(`⏱ Payment reminders sent: ${reminded}`);
    lastTickAt = new Date();
  } catch (err) {
    console.error('✖ Auction scheduler tick failed:', err.message);
  } finally {
    running = false;
  }
}

export function startAuctionScheduler() {
  if (timer) return;
  runLifecycleTick();
  timer = setInterval(runLifecycleTick, env.auctionTickMs);
  console.log(`✔ Auction scheduler running every ${env.auctionTickMs / 1000}s`);
}

export function stopAuctionScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}
