import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Artwork, Auction, Bid, Payment } from '../src/models/index.js';
import { setRazorpayClient } from '../src/services/payment.service.js';
import { bidderAlias } from '../src/utils/bidderAlias.js';
import { createAuctionDoc, createUser, loginAgent } from './helpers.js';

// Razorpay stand-in: answers after a short pause, so two refunds can overlap
let seq = 0;
const razorpayStub = {
  payments: {
    refund: vi.fn(async (_id, opts) => {
      await new Promise((resolve) => setTimeout(resolve, 150));
      return { id: `rfnd_Money${(seq += 1)}`, amount: opts.amount, status: 'processed' };
    }),
  },
};
beforeEach(() => {
  setRazorpayClient(razorpayStub);
  razorpayStub.payments.refund.mockClear();
});
afterAll(() => setRazorpayClient(null));

async function adminAgent() {
  const { user } = await createUser({ role: 'admin', name: 'Money Admin' });
  return loginAgent(user);
}

/** An ended lot won by `buyer` at `price`, with `paymentStatus` and (if paid) its payment. */
async function soldLot({ artist, profile, buyer, price = 4000, paymentStatus = 'paid', bidCount = 1 }) {
  const { artwork, auction } = await createAuctionDoc({ artist, profile, status: 'ended', startedAgoMs: 3 * 3600_000, endsInMs: -3600_000 });
  const paid = ['paid', 'refunded'].includes(paymentStatus);
  await Auction.updateOne(
    { _id: auction._id },
    {
      $set: {
        winner: buyer._id,
        currentPrice: price,
        bidCount,
        endedAt: new Date(Date.now() - 3600_000),
        paymentStatus,
        paidAt: paid ? new Date() : null,
        paymentDueAt: new Date(Date.now() - 60_000),
      },
    }
  );
  await Artwork.updateOne({ _id: artwork._id }, { $set: { status: 'sold' } });
  const payment = paid
    ? await Payment.create({
        auction: auction._id,
        artwork: artwork._id,
        buyer: buyer._id,
        seller: artist._id,
        amount: price * 100,
        razorpayOrderId: `order_M${auction._id}`,
        razorpayPaymentId: `pay_M${auction._id}`,
        status: paymentStatus,
        amountRefunded: paymentStatus === 'refunded' ? price * 100 : 0,
        paidAt: new Date(),
      })
    : null;
  return { auction, payment };
}

describe('refunds', () => {
  it('lets only one refund of a payment through at a time', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { payment } = await soldLot({ artist, profile, buyer, price: 4000 });
    const [one, two] = [await adminAgent(), await adminAgent()];

    const url = `/api/admin/payments/${payment._id}/refund`;
    const results = await Promise.all([
      one.post(url).send({ amount: 3000, reason: 'Frame damaged' }),
      two.post(url).send({ amount: 3000, reason: 'Frame damaged' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(results.find((r) => r.status === 409).body.error.message).toMatch(/another refund/i);
    expect(razorpayStub.payments.refund).toHaveBeenCalledTimes(1);

    // released afterwards: the rest can still be refunded, but not more than that
    const after = await Payment.findById(payment._id);
    expect(after.refundLockedAt).toBeNull();
    await one.post(url).send({ amount: 1500, reason: 'More damage' }).expect(400);
    await one.post(url).send({ amount: 1000, reason: 'More damage' }).expect(200);
    expect(await Payment.findById(payment._id)).toMatchObject({ status: 'refunded', amountRefunded: 400000 });
  });

  it('takes over a lock left behind by a request that died', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { payment } = await soldLot({ artist, profile, buyer, price: 4000 });
    const agent = await adminAgent();

    await Payment.updateOne({ _id: payment._id }, { $set: { refundLockedAt: new Date() } });
    await agent.post(`/api/admin/payments/${payment._id}/refund`).send({ reason: 'Busy' }).expect(409);

    await Payment.updateOne({ _id: payment._id }, { $set: { refundLockedAt: new Date(Date.now() - 5 * 60_000) } });
    await agent.post(`/api/admin/payments/${payment._id}/refund`).send({ reason: 'Stale lock' }).expect(200);
  });

  it('accepts a refund in paise up to the exact amount left', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { payment } = await soldLot({ artist, profile, buyer, price: 1000 });
    const agent = await adminAgent();
    const url = `/api/admin/payments/${payment._id}/refund`;

    await agent.post(url).send({ amount: 333.33, reason: 'Part one' }).expect(200);
    const detail = (await agent.get(`/api/admin/payments/${payment._id}`).expect(200)).body.data;
    expect(detail.refundable).toBe(666.67);
    await agent.post(url).send({ amount: 666.67, reason: 'The rest' }).expect(200);
    expect((await Payment.findById(payment._id)).status).toBe('refunded');
  });
});

describe('sales totals', () => {
  it('count partly refunded sales at what was kept', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { payment } = await soldLot({ artist, profile, buyer, price: 4000 });
    await soldLot({ artist, profile, buyer, price: 3000 });
    await soldLot({ artist, profile, buyer, price: 9000, paymentStatus: 'refunded' }); // not a sale any more
    const agent = await adminAgent();

    await agent.post(`/api/admin/payments/${payment._id}/refund`).send({ amount: 1500, reason: 'Frame damaged' }).expect(200);

    const { kpis, series, topArtists } = (await agent.get('/api/admin/overview').expect(200)).body.data;
    expect(kpis.sales).toMatchObject({ value: 5500, lots: 2 });
    expect(series.at(-1).sales).toBe(5500);
    expect(topArtists[0]).toMatchObject({ total: 5500 });

    const users = (await agent.get('/api/admin/users?role=artist').expect(200)).body.data;
    expect(users.find((u) => u.id === String(artist._id)).stats.raised).toBe(5500);
    const detail = (await agent.get(`/api/admin/users/${artist._id}`).expect(200)).body.data;
    expect(detail.stats).toMatchObject({ sales: 2, raised: 5500 });

    const studio = (await (await loginAgent(artist)).get('/api/artists/me').expect(200)).body.data.insights;
    expect(studio.raised).toBe(5500);
  });
});

describe('admin member panel', () => {
  it('shows real totals, not the length of the short lists', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    for (let i = 0; i < 11; i++) await soldLot({ artist, profile, buyer, price: 1000 + i });
    await Promise.all(
      Array.from({ length: 3 }, (_, i) =>
        Artwork.create({ artist: artist._id, profile: profile._id, title: `Extra ${i}`, medium: 'digital-painting', images: [{ url: 'https://example.com/x.webp' }] })
      )
    );
    const agent = await adminAgent();

    const collector = (await agent.get(`/api/admin/users/${buyer._id}`).expect(200)).body.data;
    expect(collector.payments).toHaveLength(10);
    expect(collector.wins).toHaveLength(10);
    expect(collector.stats).toMatchObject({ payments: 11, wins: 11 });

    const maker = (await agent.get(`/api/admin/users/${artist._id}`).expect(200)).body.data;
    expect(maker.artworks).toHaveLength(12);
    expect(maker.stats.artworks).toBe(14);
  });
});

describe('offer to the runner-up', () => {
  it('names the same bidder the action picks, skipping deactivated accounts', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: winner } = await createUser({ name: 'Slow Payer' });
    const { user: gone } = await createUser({ name: 'Gone Collector' });
    const { user: next } = await createUser({ name: 'Next Collector' });
    const { auction } = await soldLot({ artist, profile, buyer: winner, price: 3000, paymentStatus: 'awaiting' });
    await Bid.create([
      { auction: auction._id, bidder: next._id, amount: 2000 },
      { auction: auction._id, bidder: gone._id, amount: 2500 },
      { auction: auction._id, bidder: winner._id, amount: 3000 },
    ]);
    await gone.updateOne({ isActive: false });
    const agent = await adminAgent();

    const detail = (await agent.get(`/api/admin/auctions/${auction._id}`).expect(200)).body.data;
    expect(detail.runnerUp).toMatchObject({ name: 'Next Collector', amount: 2000 });
    expect(detail.paymentWindowHours).toBeGreaterThan(0);

    await agent.post(`/api/admin/auctions/${auction._id}/runner-up`).send({ reason: 'Did not pay' }).expect(200);
    expect(String((await Auction.findById(auction._id)).winner)).toBe(String(next._id));
  });
});

describe('My bids summary', () => {
  it('adds up every auction joined, with what the page needs to stay live', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: me } = await createUser();
    const { user: rival } = await createUser();

    const { auction: leading } = await createAuctionDoc({ artist, profile });
    const { auction: outbid } = await createAuctionDoc({ artist, profile });
    await Bid.create([
      { auction: leading._id, bidder: me._id, amount: 1500 },
      { auction: outbid._id, bidder: me._id, amount: 1200 },
      { auction: outbid._id, bidder: rival._id, amount: 1800 },
    ]);
    await Auction.updateOne({ _id: leading._id }, { $set: { highestBidder: me._id, currentPrice: 1500, bidCount: 1 } });
    await Auction.updateOne({ _id: outbid._id }, { $set: { highestBidder: rival._id, currentPrice: 1800, bidCount: 2 } });
    const { auction: won } = await soldLot({ artist, profile, buyer: me, price: 2000, paymentStatus: 'awaiting' });
    await Bid.create({ auction: won._id, bidder: me._id, amount: 2000 });

    const summary = (await (await loginAgent(me)).get('/api/users/me/bids/summary').expect(200)).body.data;
    expect(summary).toMatchObject({ joined: 3, won: 1 });
    expect(summary.open).toHaveLength(2);
    expect(summary.open).toEqual(
      expect.arrayContaining([
        { id: String(leading._id), viewerBidderId: bidderAlias(leading._id, me._id), state: 'leading', currentPrice: 1500 },
        { id: String(outbid._id), viewerBidderId: bidderAlias(outbid._id, me._id), state: 'outbid', currentPrice: 1800 },
      ])
    );
  });
});

describe('studio dashboard', () => {
  it('totals bids and charts sales across all of an artist’s auctions', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    await soldLot({ artist, profile, buyer, price: 4000, bidCount: 3 });
    await soldLot({ artist, profile, buyer, price: 2500, bidCount: 2, paymentStatus: 'awaiting' }); // sold, not paid yet
    await soldLot({ artist, profile, buyer, price: 9000, bidCount: 5, paymentStatus: 'refunded' });
    const { auction: live } = await createAuctionDoc({ artist, profile });
    await Auction.updateOne({ _id: live._id }, { $set: { bidCount: 4 } });

    const { insights, stats } = (await (await loginAgent(artist)).get('/api/artists/me').expect(200)).body.data;
    expect(insights.bidsReceived).toBe(3 + 2 + 5 + 4);
    expect(insights.raised).toBe(4000); // paid only
    expect(insights.sales.map((s) => s.price).sort()).toEqual([2500, 4000]); // the refunded sale is left out
    expect(stats.liveAuctions).toBe(1);
  });
});
