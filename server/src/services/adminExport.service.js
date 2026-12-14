import mongoose from 'mongoose';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { ArtistProfile, Auction, EmailFailure, Payment, PaymentEvent, User } from '../models/index.js';
import { AUCTION_PAYMENT, AUCTION_STATUS, PAYMENT_STATUS, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { escapeRegex } from '../utils/strings.js';
import { getIO, ADMIN_ROOM } from '../sockets/index.js';
import { schedulerStatus } from './auctionLifecycle.js';
import { isOverdue } from './adminDetail.service.js';
import { artworkIdsMatching } from './admin.service.js';

/* ---------- CSV export ---------- */

const MAX_ROWS = 5000;

/**
 * One CSV cell. Quotes when needed, and neutralises values a spreadsheet would run as a formula
 * (=, +, -, @, tab, carriage return at the start), the classic "CSV injection".
 */
export function csvCell(value) {
  if (value == null) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const toCsv = (columns, rows) =>
  [
    '﻿' + columns.map((c) => csvCell(c.label)).join(','),
    ...rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(',')),
  ].join('\r\n');

const day = (d) => (d ? new Date(d).toISOString() : '');

async function paymentsCsv({ status }) {
  const filter = { status: status ? { $in: status } : { $ne: PAYMENT_STATUS.CREATED } };
  const rows = await Payment.find(filter)
    .sort({ createdAt: -1 })
    .limit(MAX_ROWS)
    .populate('artwork', 'title')
    .populate('buyer', 'name email')
    .populate('seller', 'name')
    .lean();
  return toCsv(
    [
      { label: 'Artwork', value: (p) => p.artwork?.title },
      { label: 'Buyer', value: (p) => p.buyer?.name },
      { label: 'Buyer email', value: (p) => p.buyer?.email },
      { label: 'Artist', value: (p) => p.seller?.name },
      { label: 'Amount (INR)', value: (p) => (p.amount / 100).toFixed(2) },
      { label: 'Refunded (INR)', value: (p) => (p.amountRefunded / 100).toFixed(2) },
      { label: 'Status', value: (p) => p.status },
      { label: 'Method', value: (p) => p.method },
      { label: 'Razorpay payment ID', value: (p) => p.razorpayPaymentId },
      { label: 'Razorpay order ID', value: (p) => p.razorpayOrderId },
      { label: 'Duplicate', value: (p) => (p.duplicate ? 'yes' : '') },
      { label: 'Paid at (UTC)', value: (p) => day(p.paidAt) },
      { label: 'Created at (UTC)', value: (p) => day(p.createdAt) },
    ],
    rows
  );
}

async function usersCsv({ role, active, verified, q }) {
  const filter = { role: role ?? { $ne: ROLES.ADMIN } }; // admin accounts are never exported
  if (active !== undefined) filter.isActive = active;
  if (q) filter.$or = [{ name: { $regex: escapeRegex(q), $options: 'i' } }, { email: { $regex: escapeRegex(q), $options: 'i' } }];
  // same rule as the Users page: the verified filter means artists with (or without) the tick
  if (verified !== undefined) {
    const ticked = await ArtistProfile.distinct('user', { isVerified: true });
    filter.role = ROLES.ARTIST;
    filter._id = verified ? { $in: ticked } : { $nin: ticked };
  }
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .limit(MAX_ROWS)
    .select('name email role isActive createdAt lastLoginAt')
    .lean();
  const profiles = await ArtistProfile.find({ user: { $in: users.map((u) => u._id) } })
    .select('user isVerified')
    .lean();
  const tickedIds = new Set(profiles.filter((p) => p.isVerified).map((p) => String(p.user)));
  return toCsv(
    [
      { label: 'Name', value: (u) => u.name },
      { label: 'Email', value: (u) => u.email },
      { label: 'Role', value: (u) => (u.role === ROLES.BIDDER ? 'collector' : u.role) },
      { label: 'Verified artist', value: (u) => (tickedIds.has(String(u._id)) ? 'yes' : '') },
      { label: 'Active', value: (u) => (u.isActive ? 'yes' : 'no') },
      { label: 'Joined (UTC)', value: (u) => day(u.createdAt) },
      { label: 'Last sign-in (UTC)', value: (u) => day(u.lastLoginAt) },
    ],
    users
  );
}

async function auctionsCsv({ status, overdue, q }) {
  const filter = {};
  if (status) filter.status = { $in: status };
  if (q) filter.artwork = { $in: await artworkIdsMatching(q) };
  if (overdue)
    Object.assign(filter, {
      status: AUCTION_STATUS.ENDED,
      paymentStatus: AUCTION_PAYMENT.AWAITING,
      winner: { $ne: null },
      paymentDueAt: { $lt: new Date() },
    });
  const rows = await Auction.find(filter)
    .sort({ createdAt: -1 })
    .limit(MAX_ROWS)
    .populate('artwork', 'title medium')
    .populate('profile', 'displayName')
    .populate('winner', 'name')
    .lean();
  return toCsv(
    [
      { label: 'Artwork', value: (a) => a.artwork?.title },
      { label: 'Medium', value: (a) => a.artwork?.medium },
      { label: 'Artist', value: (a) => a.profile?.displayName },
      { label: 'Status', value: (a) => a.status },
      { label: 'Starting price (INR)', value: (a) => a.startingPrice },
      { label: 'Final / current price (INR)', value: (a) => a.currentPrice },
      { label: 'Bids', value: (a) => a.bidCount },
      { label: 'Winner', value: (a) => a.winner?.name },
      { label: 'Payment', value: (a) => (isOverdue(a) ? 'overdue' : a.paymentStatus) },
      { label: 'Starts (UTC)', value: (a) => day(a.startTime) },
      { label: 'Ends (UTC)', value: (a) => day(a.endTime) },
      { label: 'Cancelled by', value: (a) => a.cancelledBy },
    ],
    rows
  );
}

export async function exportCsv(kind, query) {
  const csv =
    kind === 'payments' ? await paymentsCsv(query) : kind === 'users' ? await usersCsv(query) : await auctionsCsv(query);
  const stamp = new Date().toISOString().slice(0, 10);
  return { csv, filename: `artbid-${kind}-${stamp}.csv` };
}

/* ---------- system health ---------- */

// how long the server waits before it can run queued work: a "how busy is it" gauge
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

export async function health() {
  const started = performance.now();
  let dbPingMs = null;
  let dbOk = false;
  try {
    await mongoose.connection.db.admin().ping();
    dbPingMs = Math.round(performance.now() - started);
    dbOk = true;
  } catch {
    /* reported as down */
  }

  const io = getIO();
  const memory = process.memoryUsage();
  const scheduler = schedulerStatus();
  const [webhooks, emailFailures, emailFailuresWeek] = await Promise.all([
    PaymentEvent.find().sort({ createdAt: -1 }).limit(20).lean(),
    // failures are kept 30 days; the window is explicit so the list never shows older ones
    EmailFailure.find({ createdAt: { $gte: new Date(Date.now() - 30 * 86_400_000) } })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    EmailFailure.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * 86_400_000) } }),
  ]);

  const report = {
    checkedAt: new Date().toISOString(),
    api: {
      uptimeSeconds: Math.round(process.uptime()),
      node: process.version,
      env: env.nodeEnv,
      memoryMb: Math.round(memory.rss / 1_048_576),
      heapMb: Math.round(memory.heapUsed / 1_048_576),
      // mean event-loop delay since the last check, in ms (0–5 idle, 50+ struggling)
      loadMs: Math.round((loopDelay.mean / 1e6) * 10) / 10,
    },
    database: {
      ok: dbOk,
      pingMs: dbPingMs,
      state: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] ?? 'unknown',
    },
    sockets: {
      connections: io?.engine?.clientsCount ?? 0,
      admins: io?.sockets.adapter.rooms.get(ADMIN_ROOM)?.size ?? 0,
    },
    scheduler: {
      running: scheduler.running,
      lastTickAt: scheduler.lastTickAt,
      intervalSeconds: Math.round(scheduler.intervalMs / 1000),
      healthy: Boolean(
        scheduler.running && scheduler.lastTickAt && Date.now() - scheduler.lastTickAt.getTime() < scheduler.intervalMs * 6
      ),
    },
    email: {
      configured: Boolean(env.smtpUrl),
      failuresLastWeek: emailFailuresWeek,
      recentFailures: emailFailures.map((f) => ({
        id: String(f._id),
        to: f.to,
        subject: f.subject,
        error: f.error,
        at: f.createdAt,
      })),
    },
    payments: {
      configured: Boolean(env.razorpay.keyId && env.razorpay.keySecret),
      mode: env.razorpay.keyId?.startsWith('rzp_live_') ? 'live' : 'test',
      webhookConfigured: Boolean(env.razorpay.webhookSecret),
      recentWebhooks: webhooks.map((w) => ({
        id: String(w._id),
        type: w.type,
        matched: w.matched,
        paymentId: w.paymentId,
        at: w.createdAt,
      })),
    },
  };
  loopDelay.reset();
  return report;
}
