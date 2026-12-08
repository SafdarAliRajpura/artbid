import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { Auction, Bid, Payment, User } from '../src/models/index.js';
import { app, createAuctionDoc, createUser, loginAgent } from './helpers.js';

async function adminAgent() {
  const { user } = await createUser({ role: 'admin', name: 'Kavya Admin' });
  return loginAgent(user);
}

describe('3D view data', () => {
  it('is admin-only', async () => {
    await request(app).get('/api/admin/constellation').expect(401);
    const { user } = await createUser();
    const agent = await loginAgent(user);
    for (const path of ['/api/admin/constellation', '/api/admin/bid-heatmap', '/api/admin/auction-clock', '/api/admin/money-flow']) {
      await agent.get(path).expect(403);
    }
  });

  it('builds the bid constellation and flags a collector who only bids on one artist', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist', name: 'Meera Artist' });
    const { user: other, profile: otherProfile } = await createUser({ role: 'artist' });
    const { user: loyal } = await createUser({ name: 'Loyal Bidder' });
    const { user: wide } = await createUser({ name: 'Wide Bidder' });
    const { auction: a1 } = await createAuctionDoc({ artist, profile });
    const { auction: a2 } = await createAuctionDoc({ artist, profile });
    const { auction: b1 } = await createAuctionDoc({ artist: other, profile: otherProfile });
    await Bid.create([
      { auction: a1._id, bidder: loyal._id, amount: 1000 },
      { auction: a1._id, bidder: loyal._id, amount: 1200 },
      { auction: a2._id, bidder: loyal._id, amount: 1000 },
      { auction: a1._id, bidder: wide._id, amount: 1100 },
      { auction: b1._id, bidder: wide._id, amount: 1000 },
      { auction: b1._id, bidder: wide._id, amount: 1100 },
    ]);
    // an old bid outside the 7 days doesn't count
    await Bid.collection.insertOne({
      auction: b1._id,
      bidder: loyal._id,
      amount: 900,
      createdAt: new Date(Date.now() - 20 * 86_400_000),
    });

    const agent = await adminAgent();
    const c = (await agent.get('/api/admin/constellation?days=7').expect(200)).body.data;
    const byName = Object.fromEntries(c.collectors.map((x) => [x.name, x]));
    expect(byName['Loyal Bidder']).toMatchObject({ bids: 3, lots: 2, flags: ['one-artist'] });
    expect(byName['Wide Bidder']).toMatchObject({ bids: 3, lots: 2, flags: [] });
    expect(c.lots).toHaveLength(3);
    expect(c.links).toHaveLength(4);
    await agent.get('/api/admin/constellation?days=3').expect(400);
  });

  it('counts bids by weekday and hour in Indian time', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: bidder } = await createUser();
    const { auction } = await createAuctionDoc({ artist, profile });
    // Monday 2026-11-30 14:45 UTC = Monday 20:15 IST
    const monday8pm = new Date(Math.min(Date.now() - 1000, Date.parse('2026-11-30T14:45:00Z')));
    await Bid.collection.insertMany([
      { auction: auction._id, bidder: bidder._id, amount: 1000, createdAt: monday8pm },
      { auction: auction._id, bidder: bidder._id, amount: 1100, createdAt: monday8pm },
    ]);
    const agent = await adminAgent();
    const h = (await agent.get('/api/admin/bid-heatmap?days=90').expect(200)).body.data;
    expect(h.total).toBe(2);
    expect(h.grid).toHaveLength(7);
    expect(h.grid[0]).toHaveLength(24);
    const expected = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      hour: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(monday8pm);
    const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(expected.find((p) => p.type === 'weekday').value);
    const hour = Number(expected.find((p) => p.type === 'hour').value);
    expect(h.busiest).toEqual({ day, hour, count: 2 });
  });

  it('puts live, soon-opening and just-closed lots on the auction clock', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { auction: live } = await createAuctionDoc({ artist, profile, status: 'live', endsInMs: 3_600_000 });
    const { auction: sold } = await createAuctionDoc({
      artist,
      profile,
      status: 'ended',
      startedAgoMs: 2 * 86_400_000,
      endsInMs: -3_600_000,
    });
    await Auction.updateOne({ _id: sold._id }, { $set: { winner: buyer._id } });
    const { auction: soon } = await createAuctionDoc({
      artist,
      profile,
      status: 'scheduled',
      startedAgoMs: -2 * 86_400_000,
      endsInMs: 3 * 86_400_000,
    });
    // too far ahead, too long ago, and cancelled: all off the clock
    await createAuctionDoc({ artist, profile, status: 'scheduled', startedAgoMs: -20 * 86_400_000, endsInMs: 21 * 86_400_000 });
    await createAuctionDoc({ artist, profile, status: 'ended', startedAgoMs: 6 * 86_400_000, endsInMs: -5 * 86_400_000 });
    await createAuctionDoc({ artist, profile, status: 'cancelled', endsInMs: 3_600_000 });

    const agent = await adminAgent();
    const clock = (await agent.get('/api/admin/auction-clock').expect(200)).body.data;
    expect(clock.items.map((x) => x.id).sort()).toEqual([live, sold, soon].map((a) => String(a._id)).sort());
    expect(clock.items.find((x) => x.id === String(sold._id))).toMatchObject({ status: 'ended', sold: true });
    expect(clock.items.find((x) => x.id === String(live._id))).toMatchObject({ status: 'live', sold: false });
  });

  it('shows where the money flows, with refunds', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist', name: 'Zoya Artist' });
    const { user: buyer } = await createUser({ name: 'Rich Collector' });
    const { auction, artwork } = await createAuctionDoc({ artist, profile, status: 'ended', endsInMs: -1000 });
    await Payment.create({
      auction: auction._id,
      artwork: artwork._id,
      buyer: buyer._id,
      seller: artist._id,
      amount: 500000,
      amountRefunded: 100000,
      razorpayOrderId: 'order_Flow1',
      razorpayPaymentId: 'pay_Flow1',
      status: 'partially_refunded',
      paidAt: new Date(),
    });
    const agent = await adminAgent();
    const f = (await agent.get('/api/admin/money-flow').expect(200)).body.data;
    expect(f.totals).toEqual({ paid: 5000, refunded: 1000, payments: 1 });
    expect(f.collectors[0]).toMatchObject({ name: 'Rich Collector', total: 5000 });
    expect(f.artists[0]).toMatchObject({ name: 'Zoya Artist', total: 5000 });
    expect(f.flows[0]).toMatchObject({ amount: 5000, refunded: 1000 });
  });

  it('reports how busy the server is on the health page', async () => {
    const agent = await adminAgent();
    const h = (await agent.get('/api/admin/health').expect(200)).body.data;
    expect(typeof h.api.loadMs).toBe('number');
    expect(await User.countDocuments()).toBeGreaterThan(0);
  });
});
