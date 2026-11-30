import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Auction, Bid, Notification, Payment, PaymentEvent } from '../src/models/index.js';
import { setRazorpayClient } from '../src/services/payment.service.js';
import { closeAuction } from '../src/services/auctionLifecycle.js';
import { hmacHex, verifyPaymentSignature, verifyWebhookSignature } from '../src/utils/razorpaySignature.js';
import { app, createAuctionDoc, createUser, loginAgent } from './helpers.js';

// Fake secrets from vitest.config.js: tests never reach Razorpay
const KEY_SECRET = 'unit-key-secret';
const WEBHOOK_SECRET = 'unit-webhook-secret';

let seq = 0;
const razorpayStub = {
  orders: { create: vi.fn(async (order) => ({ id: `order_Test${(seq += 1)}xyz`, amount: order.amount, currency: order.currency })) },
  payments: {
    refund: vi.fn(async (_paymentId, opts) => ({ id: `rfnd_Test${(seq += 1)}xyz`, amount: opts.amount, status: 'pending' })),
    // what Razorpay reports for a payment: by default it matches the order being verified
    fetch: vi.fn(async (paymentId) => ({ id: paymentId, method: 'netbanking', ...lookup })),
  },
};
let lookup = {};

beforeEach(() => {
  setRazorpayClient(razorpayStub);
  razorpayStub.orders.create.mockClear();
  razorpayStub.payments.refund.mockClear();
  razorpayStub.payments.fetch.mockClear();
  lookup = {};
});
afterAll(() => setRazorpayClient(null));

/** An ended auction won by a fresh collector for `price` rupees. */
async function wonLot(price = 5000) {
  const { user: artist, profile } = await createUser({ role: 'artist' });
  const { user: buyer } = await createUser();
  const { auction, artwork } = await createAuctionDoc({ artist, profile, startingPrice: price });
  const bid = await Bid.create({ auction: auction._id, bidder: buyer._id, amount: price });
  await Auction.updateOne(
    { _id: auction._id },
    {
      $set: {
        status: 'ended',
        endedAt: new Date(),
        currentPrice: price,
        bidCount: 1,
        highestBid: bid._id,
        highestBidder: buyer._id,
        winner: buyer._id,
        winningBid: bid._id,
        paymentStatus: 'awaiting',
      },
    }
  );
  return { artist, buyer, auction, artwork, agent: await loginAgent(buyer) };
}

const signCheckout = (orderId, paymentId) => hmacHex(KEY_SECRET, `${orderId}|${paymentId}`);

function sendWebhook(event, { eventId = `evt_${(seq += 1)}`, secret = WEBHOOK_SECRET } = {}) {
  const raw = JSON.stringify(event);
  return request(app)
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json')
    .set('X-Razorpay-Signature', hmacHex(secret, raw))
    .set('X-Razorpay-Event-Id', eventId)
    .send(raw);
}

const capturedEvent = ({ orderId, paymentId, amount, method = 'upi' }) => ({
  event: 'payment.captured',
  payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, status: 'captured', method } } },
  created_at: Math.floor(Date.now() / 1000),
});

describe('signatures', () => {
  it('accepts only the exact checkout signature', () => {
    const signature = signCheckout('order_A1b2c3', 'pay_D4e5f6');
    expect(verifyPaymentSignature({ orderId: 'order_A1b2c3', paymentId: 'pay_D4e5f6', signature }, KEY_SECRET)).toBe(true);
    expect(verifyPaymentSignature({ orderId: 'order_A1b2c3', paymentId: 'pay_OTHER1', signature }, KEY_SECRET)).toBe(false);
    expect(verifyPaymentSignature({ orderId: 'order_A1b2c3', paymentId: 'pay_D4e5f6', signature: signature.slice(1) }, KEY_SECRET)).toBe(false);
    expect(verifyPaymentSignature({ orderId: 'order_A1b2c3', paymentId: 'pay_D4e5f6', signature }, '')).toBe(false);
  });

  it('checks webhooks against the raw body', () => {
    const body = Buffer.from('{"event":"payment.captured"}');
    expect(verifyWebhookSignature(body, hmacHex(WEBHOOK_SECRET, body), WEBHOOK_SECRET)).toBe(true);
    expect(verifyWebhookSignature(Buffer.from('{"event":"payment.captured" }'), hmacHex(WEBHOOK_SECRET, body), WEBHOOK_SECRET)).toBe(false);
  });
});

describe('creating an order', () => {
  it('lets the winner pay, with the amount taken from the winning bid (in paise)', async () => {
    const { auction, agent } = await wonLot(5000);
    const res = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id), amount: 1 }).expect(201);

    expect(res.body.data).toMatchObject({ keyId: 'rzp_test_unit', amount: 500_000, currency: 'INR' });
    expect(res.body.data).not.toHaveProperty('keySecret');
    expect(razorpayStub.orders.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 500_000, currency: 'INR', notes: expect.objectContaining({ app: 'artbid' }) })
    );
    expect(await Payment.countDocuments({ auction: auction._id })).toBe(1);
  });

  it('reuses the open order instead of creating a new one on every click', async () => {
    const { auction, agent } = await wonLot();
    const first = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) }).expect(201);
    const second = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) }).expect(201);
    expect(second.body.data.orderId).toBe(first.body.data.orderId);
    expect(razorpayStub.orders.create).toHaveBeenCalledTimes(1);
  });

  it('refuses anyone but the winner, and live auctions', async () => {
    const { auction } = await wonLot();
    const { user: stranger } = await createUser();
    const strangerAgent = await loginAgent(stranger);
    await strangerAgent.post('/api/payments/orders').send({ auctionId: String(auction._id) }).expect(403);

    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { auction: live } = await createAuctionDoc({ artist, profile });
    await strangerAgent.post('/api/payments/orders').send({ auctionId: String(live._id) }).expect(403);

    await request(app).post('/api/payments/orders').send({ auctionId: String(auction._id) }).expect(401);
  });
});

describe('verifying a checkout', () => {
  it('marks the lot paid when the signature is right, and tells buyer and artist', async () => {
    const { auction, artist, buyer, agent } = await wonLot();
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    const orderId = body.data.orderId;

    const res = await agent
      .post('/api/payments/verify')
      .send({ razorpay_order_id: orderId, razorpay_payment_id: 'pay_Paid001', razorpay_signature: signCheckout(orderId, 'pay_Paid001') })
      .expect(200);

    expect(res.body.data).toMatchObject({ status: 'paid', canPay: false, viewer: 'buyer' });
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('paid');
    const payment = await Payment.findOne({ razorpayOrderId: orderId });
    expect(payment).toMatchObject({
      status: 'paid',
      razorpayPaymentId: 'pay_Paid001',
      confirmedBy: 'checkout',
      method: 'netbanking', // looked up from Razorpay for the receipt
      openOrderFor: null,
    });
    expect(await Notification.exists({ user: buyer._id, type: 'payment_received' })).toBeTruthy();
    expect(await Notification.exists({ user: artist._id, type: 'sale_paid' })).toBeTruthy();

    // paying again is refused
    await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) }).expect(409);
  });

  it('handles lots that ended before payments existed (no paymentStatus stored)', async () => {
    const { auction, agent } = await wonLot();
    await Auction.collection.updateOne({ _id: auction._id }, { $unset: { paymentStatus: '', paymentDueAt: '', paidAt: '' } });

    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) }).expect(201);
    expect((await Auction.collection.findOne({ _id: auction._id })).paymentStatus).toBe('awaiting');

    await Auction.collection.updateOne({ _id: auction._id }, { $unset: { paymentStatus: '' } });
    const orderId = body.data.orderId;
    await agent
      .post('/api/payments/verify')
      .send({ razorpay_order_id: orderId, razorpay_payment_id: 'pay_Legacy1', razorpay_signature: signCheckout(orderId, 'pay_Legacy1') })
      .expect(200);
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('paid');
    expect(razorpayStub.payments.refund).not.toHaveBeenCalled(); // not mistaken for a duplicate
  });

  it('rejects a forged signature and leaves the lot unpaid', async () => {
    const { auction, agent } = await wonLot();
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    await agent
      .post('/api/payments/verify')
      .send({ razorpay_order_id: body.data.orderId, razorpay_payment_id: 'pay_Forged1', razorpay_signature: 'a'.repeat(64) })
      .expect(400);
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('awaiting');
  });

  it("refuses a payment Razorpay reports for a different order or amount", async () => {
    const { auction, agent } = await wonLot(5000);
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    const orderId = body.data.orderId;
    lookup = { order_id: orderId, amount: 100 }; // paid ₹1 against a ₹5,000 order
    await agent
      .post('/api/payments/verify')
      .send({ razorpay_order_id: orderId, razorpay_payment_id: 'pay_Cheap01', razorpay_signature: signCheckout(orderId, 'pay_Cheap01') })
      .expect(400);
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('awaiting');
  });

  it('still confirms on a valid signature when Razorpay cannot be reached for details', async () => {
    const { auction, agent } = await wonLot();
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    const orderId = body.data.orderId;
    razorpayStub.payments.fetch.mockRejectedValueOnce(new Error('network down'));
    await agent
      .post('/api/payments/verify')
      .send({ razorpay_order_id: orderId, razorpay_payment_id: 'pay_Offline', razorpay_signature: signCheckout(orderId, 'pay_Offline') })
      .expect(200);
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('paid');
  });

  it("won't verify someone else's order", async () => {
    const { auction, agent } = await wonLot();
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    const { user: other } = await createUser();
    const otherAgent = await loginAgent(other);
    const orderId = body.data.orderId;
    await otherAgent
      .post('/api/payments/verify')
      .send({ razorpay_order_id: orderId, razorpay_payment_id: 'pay_Paid002', razorpay_signature: signCheckout(orderId, 'pay_Paid002') })
      .expect(404);
  });
});

describe('webhooks', () => {
  it('marks the lot paid even if the buyer closed the tab, once per event', async () => {
    const { auction, agent } = await wonLot(5000);
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    const event = capturedEvent({ orderId: body.data.orderId, paymentId: 'pay_Hook001', amount: 500_000 });

    await sendWebhook(event, { eventId: 'evt_once' }).expect(200);
    await sendWebhook(event, { eventId: 'evt_once' }).expect(200); // delivered twice

    const payment = await Payment.findOne({ razorpayOrderId: body.data.orderId });
    expect(payment).toMatchObject({ status: 'paid', method: 'upi', confirmedBy: 'webhook' });
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('paid');
    expect(await PaymentEvent.countDocuments({ eventId: 'evt_once' })).toBe(1);
    expect(await Notification.countDocuments({ type: 'payment_received' })).toBe(1);
  });

  it('rejects bad signatures', async () => {
    await sendWebhook(capturedEvent({ orderId: 'order_X', paymentId: 'pay_X', amount: 1 }), { secret: 'wrong' }).expect(400);
  });

  it('ignores events for orders that are not ArtBid orders (shared Razorpay account)', async () => {
    await sendWebhook(capturedEvent({ orderId: 'order_TurfBooking1', paymentId: 'pay_Turf1', amount: 80_000 })).expect(200);
    expect(await Payment.countDocuments()).toBe(0);
    expect(await PaymentEvent.findOne({ type: 'payment.captured' })).toMatchObject({ matched: false });
  });

  it('records a failure, then lets the same order be paid on a retry', async () => {
    const { auction, agent } = await wonLot();
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    const orderId = body.data.orderId;
    await sendWebhook({
      event: 'payment.failed',
      payload: { payment: { entity: { id: 'pay_Fail01', order_id: orderId, error_description: 'Card declined' } } },
    }).expect(200);
    expect(await Payment.findOne({ razorpayOrderId: orderId })).toMatchObject({ status: 'failed', failureReason: 'Card declined' });

    const retry = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) }).expect(201);
    expect(retry.body.data.orderId).toBe(orderId);
    await agent
      .post('/api/payments/verify')
      .send({ razorpay_order_id: orderId, razorpay_payment_id: 'pay_Retry1', razorpay_signature: signCheckout(orderId, 'pay_Retry1') })
      .expect(200);
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('paid');
  });

  it('does not accept a captured amount that differs from the order', async () => {
    const { auction, agent } = await wonLot(5000);
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    await sendWebhook(capturedEvent({ orderId: body.data.orderId, paymentId: 'pay_Short1', amount: 100 })).expect(200);
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('awaiting');
  });

  it('tracks partial and full refunds', async () => {
    const { auction, agent } = await wonLot(5000);
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    await sendWebhook(capturedEvent({ orderId: body.data.orderId, paymentId: 'pay_Ref001', amount: 500_000 })).expect(200);

    const refund = (id, amount) => ({ event: 'refund.processed', payload: { refund: { entity: { id, payment_id: 'pay_Ref001', amount } } } });
    await sendWebhook(refund('rfnd_One', 200_000)).expect(200);
    expect(await Payment.findOne({ razorpayPaymentId: 'pay_Ref001' })).toMatchObject({ status: 'partially_refunded', amountRefunded: 200_000 });
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('paid');

    await sendWebhook(refund('rfnd_Two', 300_000)).expect(200);
    expect(await Payment.findOne({ razorpayPaymentId: 'pay_Ref001' })).toMatchObject({ status: 'refunded', amountRefunded: 500_000 });
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('refunded');
  });

  it('refunds a second payment for a lot that is already paid', async () => {
    const { auction, agent, buyer, artist, artwork } = await wonLot(5000);
    const { body } = await agent.post('/api/payments/orders').send({ auctionId: String(auction._id) });
    await sendWebhook(capturedEvent({ orderId: body.data.orderId, paymentId: 'pay_First1', amount: 500_000 })).expect(200);

    // an older order (say, from another tab before the fix) gets paid afterwards
    await Payment.create({
      auction: auction._id, artwork: artwork._id, buyer: buyer._id, seller: artist._id,
      amount: 500_000, razorpayOrderId: 'order_Stale1xyz',
    });
    await sendWebhook(capturedEvent({ orderId: 'order_Stale1xyz', paymentId: 'pay_Second', amount: 500_000 })).expect(200);

    expect(razorpayStub.payments.refund).toHaveBeenCalledWith('pay_Second', expect.objectContaining({ amount: 500_000 }));
    expect(await Payment.findOne({ razorpayOrderId: 'order_Stale1xyz' })).toMatchObject({ duplicate: true });
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('paid');
  });
});

describe('payment privacy and the lifecycle', () => {
  it('keeps payment status out of public auction data, but shows it on the winner\'s own bids', async () => {
    const { auction, agent } = await wonLot();
    const pub = await request(app).get(`/api/auctions/${auction._id}`).expect(200);
    expect(pub.body.data).not.toHaveProperty('paymentStatus');
    expect(pub.body.data).not.toHaveProperty('paidAt');

    const mine = await agent.get('/api/users/me/bids').query({ filter: 'won' }).expect(200);
    expect(mine.body.data[0].payment).toMatchObject({ status: 'awaiting' });
  });

  it('lets the artist see the payment, but not other collectors', async () => {
    const { auction, artist } = await wonLot();
    const artistAgent = await loginAgent(artist);
    const res = await artistAgent.get(`/api/payments/auctions/${auction._id}`).expect(200);
    expect(res.body.data).toMatchObject({ viewer: 'seller', canPay: false, status: 'awaiting' });

    const { user: other } = await createUser();
    await (await loginAgent(other)).get(`/api/payments/auctions/${auction._id}`).expect(403);
  });

  it('gives the winner a payment window when an auction closes', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { auction } = await createAuctionDoc({ artist, profile });
    const bid = await Bid.create({ auction: auction._id, bidder: buyer._id, amount: 1000 });
    await Auction.updateOne(
      { _id: auction._id },
      { $set: { endTime: new Date(Date.now() - 1000), highestBid: bid._id, highestBidder: buyer._id, currentPrice: 1000 } }
    );

    await closeAuction(auction._id);
    const closed = await Auction.findById(auction._id);
    expect(closed.paymentStatus).toBe('awaiting');
    expect(closed.paymentDueAt.getTime() - Date.now()).toBeGreaterThan(47 * 3_600_000);
  });
});
