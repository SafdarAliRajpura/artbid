import Razorpay from 'razorpay';
import { Auction, Payment, PaymentEvent, User } from '../models/index.js';
import { AUCTION_PAYMENT, AUCTION_STATUS, NOTIFICATION_TYPES, PAYMENT_STATUS } from '../config/constants.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { isSameUser } from '../utils/bidderAlias.js';
import { formatRupees } from '../utils/money.js';
import { verifyPaymentSignature, verifyWebhookSignature } from '../utils/razorpaySignature.js';
import { notify } from './notification.service.js';
import { sendEmail } from './email.service.js';
import { paymentReceiptEmail, salePaidEmail } from './emailTemplates.js';
import { publishActivity, ACTIVITY } from './adminFeed.js';

/**
 * Payments for won auctions (Razorpay Orders + Standard Checkout).
 *
 * - The amount always comes from the winning bid in the database, in paise.
 * - A payment counts as paid only after its signature is checked (checkout) or a signed webhook
 *   arrives. Both paths call the same idempotent markPaid, so either can come first, or twice.
 * - The Razorpay account may be shared with another project: events for orders we don't know
 *   are ignored.
 */

const { CREATED, FAILED, PAID, PARTIALLY_REFUNDED, REFUNDED } = PAYMENT_STATUS;
const OPEN = [CREATED, FAILED]; // an order that can still be paid
const PAYABLE = [AUCTION_PAYMENT.NONE, AUCTION_PAYMENT.AWAITING];
// Lots that ended before payments existed have no paymentStatus field at all: `null` matches them
const PAYABLE_FILTER = { $in: [...PAYABLE, null] };

/* ---------- Razorpay client (replaceable in tests) ---------- */

let client = null;

/** Tests pass a stand-in; pass null to go back to the real client. */
export function setRazorpayClient(stub) {
  client = stub;
}

function razorpay() {
  if (client) return client;
  if (!env.razorpay.keyId || !env.razorpay.keySecret) throw new ApiError(503, 'Payments are not set up yet');
  client = new Razorpay({ key_id: env.razorpay.keyId, key_secret: env.razorpay.keySecret });
  return client;
}

/** Razorpay SDK errors carry { statusCode, error: { description } }: never pass them straight through. */
async function callRazorpay(label, fn) {
  try {
    return await fn();
  } catch (err) {
    console.error(`✖ Razorpay ${label} failed:`, err?.error?.description ?? err?.message ?? err);
    throw new ApiError(502, "We couldn't reach the payment provider. Please try again in a moment.");
  }
}

export const toPaise = (rupees) => Math.round(Number(rupees) * 100);

/* ---------- Order creation ---------- */

async function loadWonAuction(auctionId, userId) {
  const auction = await Auction.findById(auctionId)
    .populate('winningBid', 'amount')
    .populate('artwork', 'title images');
  if (!auction) throw ApiError.notFound('Auction not found');
  if (auction.status !== AUCTION_STATUS.ENDED || !isSameUser(auction.winner, userId)) {
    throw ApiError.forbidden('Only the winner of this auction can pay for it');
  }
  return auction;
}

const priceOf = (auction) => auction.winningBid?.amount ?? auction.currentPrice;

/**
 * Creates (or reuses) the Razorpay order for the winner of an ended auction.
 * Returns what Checkout needs; the key id is public, the secret never leaves the server.
 */
export async function createOrder(user, auctionId) {
  const auction = await loadWonAuction(auctionId, user._id);
  if (auction.paymentStatus === AUCTION_PAYMENT.PAID) throw ApiError.conflict('This lot is already paid for');
  if (auction.paymentStatus === AUCTION_PAYMENT.REFUNDED) {
    throw ApiError.conflict('The payment for this lot was refunded. Please contact us.');
  }

  const amount = toPaise(priceOf(auction));
  let payment = await Payment.findOne({ openOrderFor: auction._id });

  if (!payment) {
    const order = await callRazorpay('order', () =>
      razorpay().orders.create({
        amount,
        currency: 'INR',
        receipt: `artbid_${auction.id}`, // 31 characters (Razorpay allows 40)
        notes: { app: 'artbid', auctionId: auction.id, buyerId: String(user._id) },
      })
    );
    try {
      payment = await Payment.create({
        auction: auction._id,
        artwork: auction.artwork._id,
        buyer: user._id,
        seller: auction.artist,
        amount,
        currency: 'INR',
        razorpayOrderId: order.id,
        openOrderFor: auction._id,
      });
    } catch (err) {
      // two clicks at once: the other request created the open order first, use that one
      if (err?.code !== 11000) throw err;
      payment = await Payment.findOne({ openOrderFor: auction._id });
      if (!payment) throw err;
    }
  }

  if (auction.paymentStatus === AUCTION_PAYMENT.NONE) {
    await Auction.updateOne(
      { _id: auction._id, paymentStatus: { $in: [AUCTION_PAYMENT.NONE, null] } },
      { $set: { paymentStatus: AUCTION_PAYMENT.AWAITING } }
    );
  }

  return {
    keyId: env.razorpay.keyId,
    orderId: payment.razorpayOrderId,
    amount: payment.amount,
    currency: payment.currency,
    description: auction.artwork?.title ?? 'Artwork',
    prefill: { name: user.name, email: user.email },
  };
}

/* ---------- Marking paid (checkout and webhook share this) ---------- */

async function announcePaid(payment) {
  const [auction, buyer, seller] = await Promise.all([
    Auction.findById(payment.auction).populate('artwork', 'title'),
    User.findById(payment.buyer).select('name email'),
    User.findById(payment.seller).select('name email'),
  ]);
  const title = auction?.artwork?.title ?? 'your artwork';
  const rupees = payment.amount / 100;
  publishActivity({
    type: ACTIVITY.PAYMENT,
    title: `${buyer?.name ?? 'A collector'} paid ${formatRupees(rupees)}`,
    detail: `for "${title}"`,
    amount: rupees,
    link: '/admin/payments',
  });
  const data = { auctionId: String(payment.auction), artworkId: String(payment.artwork), title, amount: rupees };

  await Promise.all([
    notify({
      user: payment.buyer,
      type: NOTIFICATION_TYPES.PAYMENT_RECEIVED,
      title: 'Payment received',
      message: `Your payment of ${formatRupees(rupees)} for "${title}" is complete. It's yours.`,
      link: `/me/payments/${payment.auction}`,
      data,
    }),
    notify({
      user: payment.seller,
      type: NOTIFICATION_TYPES.SALE_PAID,
      title: 'Your sale is paid',
      message: `${buyer?.name ?? 'The collector'} paid ${formatRupees(rupees)} for "${title}".`,
      link: `/auctions/${payment.auction}`,
      data,
    }),
  ]);

  const receiptUrl = `${env.appUrl}/me/payments/${payment.auction}`;
  const emails = [];
  if (buyer) emails.push(sendEmail({ to: buyer.email, ...paymentReceiptEmail({ name: buyer.name, title, amount: rupees, url: receiptUrl, paymentId: payment.razorpayPaymentId }) }));
  if (seller && buyer) {
    emails.push(sendEmail({ to: seller.email, ...salePaidEmail({ name: seller.name, title, amount: rupees, url: `${env.appUrl}/auctions/${payment.auction}`, buyerName: buyer.name, buyerEmail: buyer.email }) }));
  }
  await Promise.all(emails);
}

/** A second order got paid after the lot was already paid: refund it in full straight away. */
async function refundDuplicate(payment) {
  await Payment.updateOne({ _id: payment._id }, { $set: { duplicate: true } });
  const refund = await callRazorpay('duplicate refund', () =>
    razorpay().payments.refund(payment.razorpayPaymentId, {
      amount: payment.amount,
      speed: 'normal',
      notes: { app: 'artbid', reason: 'duplicate payment for an already paid lot' },
    })
  );
  await applyRefund({ refundId: refund.id, paymentId: payment.razorpayPaymentId, amount: refund.amount, status: refund.status });
}

/**
 * Marks the order paid (once). Returns the payment, or null when the order isn't ours.
 * `amount` (paise), when given, must match what we charged.
 */
export async function markPaid({ orderId, paymentId, method = '', amount, by }) {
  const existing = await Payment.findOne({ razorpayOrderId: orderId });
  if (!existing) return null;
  if (amount != null && amount !== existing.amount) {
    console.error(`✖ Payment ${paymentId} for order ${orderId}: amount ${amount} ≠ expected ${existing.amount}`);
    return existing;
  }

  const payment = await Payment.findOneAndUpdate(
    { _id: existing._id, status: { $in: OPEN } },
    {
      $set: {
        status: PAID,
        razorpayPaymentId: paymentId,
        paidAt: new Date(),
        confirmedBy: by,
        failureReason: '',
        openOrderFor: null,
        ...(method && { method }),
      },
    },
    { new: true }
  );

  if (!payment) {
    // already paid: the second confirmation can still fill in the method
    if (method && !existing.method) await Payment.updateOne({ _id: existing._id }, { $set: { method } });
    return existing;
  }

  // only the current winner's payment settles the lot (an admin may have passed it to the runner-up)
  const auction = await Auction.findOneAndUpdate(
    { _id: payment.auction, paymentStatus: PAYABLE_FILTER, winner: payment.buyer },
    { $set: { paymentStatus: AUCTION_PAYMENT.PAID, paidAt: payment.paidAt } },
    { new: true }
  );
  if (!auction) {
    await refundDuplicate(payment).catch((err) => console.error('✖ Duplicate refund failed:', err.message));
    return payment;
  }

  await announcePaid(payment).catch((err) => console.error('✖ Payment notifications failed:', err.message));
  return payment;
}

/** Checkout finished in the browser: check the signature, then mark the order paid. */
export async function verifyCheckout(user, { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature }) {
  const payment = await Payment.findOne({ razorpayOrderId: orderId });
  if (!payment || !isSameUser(payment.buyer, user._id)) throw ApiError.notFound('Payment not found');
  if (!verifyPaymentSignature({ orderId, paymentId, signature }, env.razorpay.keySecret)) {
    throw ApiError.badRequest("We couldn't verify this payment. If money was taken, it will be confirmed or refunded automatically.");
  }
  // Ask Razorpay about the payment too: it fills in the method for the receipt and double-checks
  // the amount and order. If Razorpay can't be reached, the valid signature is enough.
  const details = await razorpay()
    .payments.fetch(paymentId)
    .catch((err) => {
      console.error('✖ Razorpay payment lookup failed:', err?.error?.description ?? err?.message ?? err);
      return null;
    });
  const mismatch = (field, expected) => details?.[field] != null && details[field] !== expected;
  if (mismatch('order_id', orderId) || mismatch('amount', payment.amount)) {
    throw ApiError.badRequest("This payment doesn't match your order. If money was taken, it will be refunded.");
  }
  await markPaid({ orderId, paymentId, method: details?.method ?? '', by: 'checkout' });
  return paymentSummary(payment.auction, user);
}

/* ---------- Refunds ---------- */

const REFUND_RANK = { pending: 0, failed: 1, processed: 2 };

/** Records a refund (from a webhook, or one we started). Returns false if the payment isn't ours. */
export async function applyRefund({ refundId, paymentId, amount, status }) {
  const payment = await Payment.findOne({ razorpayPaymentId: paymentId });
  if (!payment) return false;

  const known = payment.refunds.find((r) => r.razorpayRefundId === refundId);
  if (known) {
    if ((REFUND_RANK[status] ?? 0) > (REFUND_RANK[known.status] ?? 0)) known.status = status; // never step back
  } else {
    payment.refunds.push({ razorpayRefundId: refundId, amount, status: status ?? 'pending' });
  }

  payment.amountRefunded = payment.refunds.filter((r) => r.status === 'processed').reduce((sum, r) => sum + r.amount, 0);
  if (payment.amountRefunded >= payment.amount) payment.status = REFUNDED;
  else if (payment.amountRefunded > 0) payment.status = PARTIALLY_REFUNDED;
  await payment.save();

  if (payment.status === REFUNDED && !payment.duplicate) {
    const auction = await Auction.findOneAndUpdate(
      { _id: payment.auction, paymentStatus: AUCTION_PAYMENT.PAID },
      { $set: { paymentStatus: AUCTION_PAYMENT.REFUNDED } }
    );
    if (auction) {
      publishActivity({ type: ACTIVITY.REFUND, title: `Refunded ${formatRupees(payment.amount / 100)}`, detail: 'The full payment went back to the buyer', amount: payment.amount / 100, link: '/admin/payments' });
      await notify({
        user: payment.buyer,
        type: NOTIFICATION_TYPES.SYSTEM,
        title: 'Refund processed',
        message: `${formatRupees(payment.amount / 100)} is on its way back to you. It usually arrives in 5–7 working days.`,
        link: `/me/payments/${payment.auction}`,
      }).catch(() => {});
    }
  }
  return true;
}

// A lock older than this is from a request that died midway; the next refund may take it over.
const REFUND_LOCK_MS = 2 * 60 * 1000;

/**
 * An admin refunds a paid sale, in full or in part (`amount` in paise; default: what's left).
 * Razorpay processes it; the result (and any later webhook) is recorded by applyRefund.
 *
 * One refund per payment at a time: the payment is locked before the remaining amount is
 * checked and released once Razorpay's answer is recorded. Without it, two admins (or two tabs)
 * could each see the same amount left and both send it.
 */
export async function refundPayment(paymentId, { amount, reason = '' } = {}) {
  const lockedAt = new Date();
  const payment = await Payment.findOneAndUpdate(
    {
      _id: paymentId,
      $or: [{ refundLockedAt: null }, { refundLockedAt: { $lt: new Date(lockedAt.getTime() - REFUND_LOCK_MS) } }],
    },
    { $set: { refundLockedAt: lockedAt } },
    { new: true }
  );
  if (!payment) {
    if (!(await Payment.exists({ _id: paymentId }))) throw ApiError.notFound('Payment not found');
    throw ApiError.conflict('Another refund of this payment is being processed. Please try again in a moment.');
  }

  try {
    if (![PAID, PARTIALLY_REFUNDED].includes(payment.status) || !payment.razorpayPaymentId) {
      throw ApiError.conflict('Only paid payments can be refunded');
    }

    const pending = payment.refunds.filter((r) => r.status === 'pending').reduce((sum, r) => sum + r.amount, 0);
    const remaining = payment.amount - payment.amountRefunded - pending;
    if (remaining <= 0) throw ApiError.conflict('This payment has already been refunded in full');
    const value = amount ?? remaining;
    if (value > remaining) throw ApiError.badRequest(`You can refund at most ${formatRupees(remaining / 100)}`);

    const refund = await callRazorpay('refund', () =>
      razorpay().payments.refund(payment.razorpayPaymentId, {
        amount: value,
        speed: 'normal',
        notes: { app: 'artbid', reason: reason.slice(0, 200) || 'refund by ArtBid' },
      })
    );
    await applyRefund({ refundId: refund.id, paymentId: payment.razorpayPaymentId, amount: refund.amount, status: refund.status });
    return { payment: await Payment.findById(payment._id), refund: { id: refund.id, amount: refund.amount, status: refund.status } };
  } finally {
    // only our own lock (a stale one may have been taken over meanwhile)
    await Payment.updateOne({ _id: payment._id, refundLockedAt: lockedAt }, { $set: { refundLockedAt: null } });
  }
}

/* ---------- Webhooks ---------- */

/** Applies one Razorpay event. Returns true when it concerned an ArtBid order. */
async function applyEvent(event) {
  const paymentEntity = event?.payload?.payment?.entity;
  const refundEntity = event?.payload?.refund?.entity;

  switch (event?.event) {
    case 'payment.captured':
    case 'order.paid': {
      if (!paymentEntity?.order_id) return false;
      const payment = await markPaid({
        orderId: paymentEntity.order_id,
        paymentId: paymentEntity.id,
        method: paymentEntity.method ?? '',
        amount: paymentEntity.amount,
        by: 'webhook',
      });
      return Boolean(payment);
    }
    case 'payment.failed': {
      if (!paymentEntity?.order_id) return false;
      const result = await Payment.updateOne(
        { razorpayOrderId: paymentEntity.order_id, status: { $in: OPEN } },
        { $set: { status: FAILED, failureReason: paymentEntity.error_description ?? 'The payment failed' } }
      );
      return result.matchedCount > 0 || Boolean(await Payment.exists({ razorpayOrderId: paymentEntity.order_id }));
    }
    case 'refund.created':
    case 'refund.processed':
    case 'refund.failed': {
      if (!refundEntity?.payment_id) return false;
      const status = event.event === 'refund.processed' ? 'processed' : event.event === 'refund.failed' ? 'failed' : 'pending';
      return applyRefund({ refundId: refundEntity.id, paymentId: refundEntity.payment_id, amount: refundEntity.amount, status });
    }
    default:
      return false; // other events (payment.authorized…) need nothing: capture is automatic
  }
}

/**
 * POST /api/payments/webhook. `rawBody` must be the exact bytes Razorpay sent (the signature
 * covers them). Safe to receive the same event twice: handling is idempotent, and handled
 * event ids are recorded.
 */
export async function handleWebhook({ rawBody, signature, eventId }) {
  if (!env.razorpay.webhookSecret) throw new ApiError(503, 'Webhook secret is not configured');
  if (!verifyWebhookSignature(rawBody, signature, env.razorpay.webhookSecret)) {
    throw ApiError.badRequest('Invalid webhook signature');
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw ApiError.badRequest('Malformed webhook body');
  }

  const entity = event?.payload?.payment?.entity ?? event?.payload?.refund?.entity;
  const id = eventId || `${event?.event}:${entity?.id ?? 'unknown'}:${event?.created_at ?? ''}`;
  if (await PaymentEvent.exists({ eventId: id })) return { duplicate: true };

  const matched = await applyEvent(event);
  try {
    await PaymentEvent.create({
      eventId: id,
      type: String(event?.event ?? 'unknown'),
      orderId: event?.payload?.payment?.entity?.order_id ?? '',
      paymentId: event?.payload?.payment?.entity?.id ?? event?.payload?.refund?.entity?.payment_id ?? '',
      matched,
    });
  } catch (err) {
    if (err?.code !== 11000) throw err; // delivered twice at the same moment: already recorded
  }
  return { matched };
}

/* ---------- Reading ---------- */

/** The winner's (or the artist's) view of a won lot's payment: shown on the payment page. */
export async function paymentSummary(auctionId, user) {
  const auction = await Auction.findById(auctionId)
    .populate('winningBid', 'amount')
    .populate('artwork', 'title images')
    .populate('profile', 'displayName slug');
  if (!auction) throw ApiError.notFound('Auction not found');

  const isBuyer = isSameUser(auction.winner, user._id);
  const isSeller = isSameUser(auction.artist, user._id);
  if (auction.status !== AUCTION_STATUS.ENDED || (!isBuyer && !isSeller)) {
    throw ApiError.forbidden('Only the winner or the artist can see this payment');
  }

  const latest = await Payment.findOne({ auction: auction._id, duplicate: false }).sort({ createdAt: -1 });
  const status = auction.paymentStatus === AUCTION_PAYMENT.NONE ? AUCTION_PAYMENT.AWAITING : auction.paymentStatus;

  return {
    auctionId: auction.id,
    viewer: isBuyer ? 'buyer' : 'seller',
    artwork: {
      id: String(auction.artwork?._id ?? ''),
      title: auction.artwork?.title ?? 'Artwork',
      image: auction.artwork?.images?.[0] ?? null,
    },
    artist: auction.profile ? { name: auction.profile.displayName, slug: auction.profile.slug } : null,
    amount: priceOf(auction),
    status, // awaiting | paid | refunded
    dueAt: auction.paymentDueAt,
    paidAt: auction.paidAt,
    canPay: isBuyer && PAYABLE.includes(auction.paymentStatus),
    testMode: env.razorpay.keyId.startsWith('rzp_test_'),
    payment: latest
      ? {
          status: latest.status,
          method: latest.method,
          reference: latest.razorpayPaymentId,
          failureReason: latest.status === FAILED ? latest.failureReason : '',
          amountRefunded: latest.amountRefunded / 100,
        }
      : null,
  };
}
