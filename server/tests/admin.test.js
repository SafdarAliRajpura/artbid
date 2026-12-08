import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  AdminAction,
  ArtistProfile,
  Artwork,
  Auction,
  Bid,
  ContactMessage,
  Notification,
  Payment,
  User,
} from '../src/models/index.js';
import { setRazorpayClient } from '../src/services/payment.service.js';
import { dayKey, dayKeys, startOfDay } from '../src/services/admin.service.js';
import { app, createAuctionDoc, createUser, loginAgent } from './helpers.js';

const razorpayStub = {
  payments: { refund: vi.fn(async (_id, opts) => ({ id: `rfnd_Admin${Date.now()}`, amount: opts.amount, status: 'processed' })) },
};
beforeEach(() => {
  setRazorpayClient(razorpayStub);
  razorpayStub.payments.refund.mockClear();
});
afterAll(() => setRazorpayClient(null));

async function adminAgent() {
  const { user } = await createUser({ role: 'admin', name: 'Kavya Admin' });
  return { admin: user, agent: await loginAgent(user) };
}

/** An ended, paid lot with its payment: what the overview and refunds work from. */
async function paidSale({ artist, profile, buyer, price = 5000, paidAt = new Date() }) {
  const { artwork, auction } = await createAuctionDoc({
    artist,
    profile,
    status: 'ended',
    startedAgoMs: 3 * 3600_000,
    endsInMs: -3600_000,
  });
  await Auction.updateOne(
    { _id: auction._id },
    {
      $set: {
        winner: buyer._id,
        currentPrice: price,
        bidCount: 1,
        endedAt: new Date(Date.now() - 3600_000),
        paymentStatus: 'paid',
        paidAt,
      },
    }
  );
  await Artwork.updateOne({ _id: artwork._id }, { $set: { status: 'sold' } });
  const payment = await Payment.create({
    auction: auction._id,
    artwork: artwork._id,
    buyer: buyer._id,
    seller: artist._id,
    amount: price * 100,
    razorpayOrderId: `order_Adm${auction._id}`,
    razorpayPaymentId: `pay_Adm${auction._id}`,
    status: 'paid',
    paidAt,
  });
  return { artwork, auction, payment };
}

describe('admin access', () => {
  it('lets only admins in', async () => {
    await request(app).get('/api/admin/overview').expect(401);

    const { user: collector } = await createUser();
    await (await loginAgent(collector)).get('/api/admin/overview').expect(403);
    const { user: artist } = await createUser({ role: 'artist' });
    await (await loginAgent(artist)).get('/api/admin/users').expect(403);

    const { agent } = await adminAgent();
    await agent.get('/api/admin/overview').expect(200);
  });

  it('can never be chosen at sign-up', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Sneaky', email: 'sneaky@test.dev', password: 'Password@123', role: 'admin' })
      .expect(400);
    expect(res.body.error.details[0].field).toBe('role');
    expect(await User.exists({ email: 'sneaky@test.dev' })).toBeNull();
  });

  it('keeps admins out of bidding and selling', async () => {
    const { agent } = await adminAgent();
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { auction } = await createAuctionDoc({ artist, profile });
    await agent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1000 }).expect(403);
  });
});

describe('overview', () => {
  it('counts days in Indian time', () => {
    expect(dayKey(new Date('2026-12-01T20:00:00Z'))).toBe('2026-12-02'); // 1:30 am IST
    const from = startOfDay(new Date('2026-12-02T06:00:00Z'), 6);
    expect(from.toISOString()).toBe('2026-11-25T18:30:00.000Z');
    expect(dayKeys(from, 7)).toEqual([
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });

  it('adds up sales, bids, sign-ups and sell-through', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    await paidSale({ artist, profile, buyer, price: 7000 });
    await paidSale({ artist, profile, buyer, price: 3000, paidAt: new Date(Date.now() - 40 * 86_400_000) }); // the 30 days before
    const { auction: live } = await createAuctionDoc({ artist, profile });
    await Bid.create({ auction: live._id, bidder: buyer._id, amount: 1000 });

    const { agent } = await adminAgent();
    const { body } = await agent.get('/api/admin/overview?days=30').expect(200);
    const { kpis, series, totals, topArtists } = body.data;

    expect(kpis.sales).toMatchObject({ value: 7000, previous: 3000, lots: 1 });
    expect(kpis.live.value).toBe(1);
    expect(kpis.bids.today).toBe(1);
    expect(kpis.newUsers.value).toBe(2); // the artist and the buyer: admins don't count
    expect(series).toHaveLength(30);
    expect(series.at(-1).sales).toBe(7000);
    expect(totals).toMatchObject({ artists: 1, collectors: 1, admins: 1, newArtists: 1, newCollectors: 1 });
    expect(topArtists[0]).toMatchObject({ total: 7000, count: 1 });

    await agent.get('/api/admin/overview?days=12').expect(400);
  });

  it('lists recent activity, newest first, without emails', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser({ name: 'Rhea Bidder' });
    await paidSale({ artist, profile, buyer });
    const { agent } = await adminAgent();
    const { body } = await agent.get('/api/admin/activity').expect(200);
    expect(body.data.map((i) => i.type)).toEqual(expect.arrayContaining(['payment', 'signup', 'auction_ended']));
    const times = body.data.map((i) => new Date(i.at).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(JSON.stringify(body.data)).not.toContain('@');
  });
});

describe('users', () => {
  it('deactivates an account, which is then refused everywhere, and logs it', async () => {
    const { user } = await createUser({ name: 'Spam Bidder' });
    const userAgent = await loginAgent(user);
    const { agent, admin } = await adminAgent();

    await agent.patch(`/api/admin/users/${user._id}`).send({ active: false }).expect(400); // a reason is required
    await agent.patch(`/api/admin/users/${user._id}`).send({ active: false, reason: 'Fake bids' }).expect(200);

    await userAgent.get('/api/auth/me').expect(403);
    const log = await AdminAction.findOne({ targetId: user._id });
    expect(log).toMatchObject({ action: 'user.deactivated', reason: 'Fake bids' });
    expect(String(log.admin)).toBe(String(admin._id));

    const { body } = await agent.get('/api/admin/users?active=false').expect(200);
    expect(body.data.map((u) => u.name)).toEqual(['Spam Bidder']);

    await agent.patch(`/api/admin/users/${user._id}`).send({ active: true, reason: 'Cleared' }).expect(200);
    await userAgent.get('/api/auth/me').expect(200);
  });

  it('numbers members in the order they joined, counts the plaques and filters verified artists', async () => {
    const { agent } = await adminAgent();
    const { user: first } = await createUser({ name: 'First Collector' });
    const { profile } = await createUser({ role: 'artist', name: 'Ticked Artist' });
    await createUser({ role: 'artist', name: 'Plain Artist' });
    const { user: gone } = await createUser({ name: 'Gone Collector' });
    await ArtistProfile.updateOne({ _id: profile._id }, { isVerified: true });
    await User.updateOne({ _id: gone._id }, { isActive: false });

    const { body } = await agent.get('/api/admin/users').expect(200);
    expect(body.meta.counts).toMatchObject({ bidder: 2, artist: 2, deactivated: 1, verified: 1 });
    const no = Object.fromEntries(body.data.map((u) => [u.name, u.memberNo]));
    expect(no).toEqual({ 'First Collector': 1, 'Ticked Artist': 2, 'Plain Artist': 3, 'Gone Collector': 4 });
    expect(String(first._id)).toBe(body.data.find((u) => u.memberNo === 1).id);

    const ticked = (await agent.get('/api/admin/users?verified=true').expect(200)).body.data;
    expect(ticked.map((u) => u.name)).toEqual(['Ticked Artist']);
    const plain = (await agent.get('/api/admin/users?verified=false').expect(200)).body.data;
    expect(plain.map((u) => u.name)).toEqual(['Plain Artist']);
  });

  it("won't deactivate yourself or another admin", async () => {
    const { agent, admin } = await adminAgent();
    const { user: other } = await createUser({ role: 'admin', name: 'Other Admin' });
    await agent.patch(`/api/admin/users/${admin._id}`).send({ active: false, reason: 'oops' }).expect(400);
    await agent.patch(`/api/admin/users/${other._id}`).send({ active: false, reason: 'oops' }).expect(403);
  });
});

describe('auctions', () => {
  it('cancels a live auction: bids stop, bidders are told, the artwork is free again', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: bidder } = await createUser();
    const bidderAgent = await loginAgent(bidder);
    const { auction, artwork } = await createAuctionDoc({ artist, profile });
    await bidderAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1000 }).expect(201);

    const { agent } = await adminAgent();
    const res = await agent
      .post(`/api/admin/auctions/${auction._id}/cancel`)
      .send({ reason: 'Not the artist’s own work' })
      .expect(200);
    expect(res.body.data).toMatchObject({ status: 'cancelled', cancelledBy: 'admin' });

    expect((await Artwork.findById(artwork._id)).status).toBe('available');
    await bidderAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 2000 }).expect(409);
    const told = await Notification.find({ title: /cancelled/ }).select('user');
    expect(told.map((n) => String(n.user)).sort()).toEqual([String(artist._id), String(bidder._id)].sort());

    // the public page shows it was cancelled, not the admin's reason
    const pub = await request(app).get(`/api/auctions/${auction._id}`).expect(200);
    expect(pub.body.data.status).toBe('cancelled');
    expect(pub.body.data.cancelReason).toBeUndefined();

    await agent.post(`/api/admin/auctions/${auction._id}/cancel`).send({ reason: 'Again' }).expect(409);
  });
});

describe('artworks', () => {
  it('lists the mediums that have works, most first', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const image = [{ url: 'https://example.com/a.webp', width: 800, height: 1000 }];
    await Artwork.create(
      ['painting', 'painting', 'photography'].map((medium, i) => ({
        artist: artist._id,
        profile: profile._id,
        title: `Work ${i + 1}`,
        medium,
        images: image,
      }))
    );
    const res = await request(app).get('/api/artworks/mediums').expect(200);
    expect(res.body.data).toEqual([
      { medium: 'painting', count: 2 },
      { medium: 'photography', count: 1 },
    ]);
  });

  it('hides an artwork from public pages, but not from its artist', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const artwork = await Artwork.create({
      artist: artist._id,
      profile: profile._id,
      title: 'Borrowed Sunset',
      medium: 'digital-painting',
      images: [{ url: 'https://example.com/a.webp', width: 800, height: 1000 }],
    });
    const { agent } = await adminAgent();
    await agent
      .patch(`/api/admin/artworks/${artwork._id}`)
      .send({ hidden: true, reason: 'Copied from another artist' })
      .expect(200);

    await request(app).get(`/api/artworks/${artwork._id}`).expect(404);
    const list = await request(app).get('/api/artworks').expect(200);
    expect(list.body.data).toHaveLength(0);
    // and its medium no longer counts as a gallery room
    expect((await request(app).get('/api/artworks/mediums').expect(200)).body.data).toEqual([]);

    const artistAgent = await loginAgent(artist);
    const own = await artistAgent.get(`/api/artworks/${artwork._id}`).expect(200);
    expect(own.body.data).toMatchObject({ hidden: true, hiddenReason: 'Copied from another artist' });
    const mine = await artistAgent.get(`/api/artworks?artist=${artist._id}`).expect(200);
    expect(mine.body.data).toHaveLength(1);

    // the artist's public page skips it too; their studio (same list, signed in) still has it
    const slug = (await ArtistProfile.findById(profile._id)).slug;
    expect((await request(app).get(`/api/artists/${slug}/artworks`).expect(200)).body.data).toHaveLength(0);
    expect((await artistAgent.get(`/api/artists/${slug}/artworks`).expect(200)).body.data).toHaveLength(1);

    // and it can't be put up for auction while hidden
    const start = new Date(Date.now() + 3600_000).toISOString();
    const end = new Date(Date.now() + 2 * 86_400_000).toISOString();
    await artistAgent
      .post('/api/auctions')
      .send({ artworkId: String(artwork._id), startingPrice: 1000, minIncrement: 100, startTime: start, endTime: end })
      .expect(409);

    await agent
      .patch(`/api/admin/artworks/${artwork._id}`)
      .send({ hidden: false, reason: 'Artist proved it is theirs' })
      .expect(200);
    await request(app).get(`/api/artworks/${artwork._id}`).expect(200);
  });

  it('counts the plaques, filters by status and puts each work’s latest lot on its label', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const image = [{ url: 'https://example.com/a.webp', width: 800, height: 1000 }];
    await Artwork.create([
      { artist: artist._id, profile: profile._id, title: 'Quiet Field', medium: 'painting', images: image, year: 2024 },
      { artist: artist._id, profile: profile._id, title: 'Copied', medium: 'painting', images: image, hidden: true },
    ]);
    const { artwork: live } = await createAuctionDoc({ artist, profile, startingPrice: 1500 });
    const { artwork: sold, auction: sale } = await createAuctionDoc({
      artist,
      profile,
      status: 'ended',
      endsInMs: -1000,
    });
    await Artwork.updateOne({ _id: sold._id }, { status: 'sold' });
    await Auction.updateOne({ _id: sale._id }, { winner: artist._id, currentPrice: 2600 });
    const { agent } = await adminAgent();

    const all = (await agent.get('/api/admin/artworks').expect(200)).body;
    expect(all.meta.counts).toEqual({ onShow: 3, available: 1, inAuction: 1, sold: 1, hidden: 1 });
    const byTitle = Object.fromEntries(all.data.map((w) => [w.title, w]));
    expect(byTitle['Quiet Field']).toMatchObject({ year: 2024, lot: null });
    expect(all.data.find((w) => w.id === String(live._id)).lot).toMatchObject({ status: 'live', price: 1500, sold: false });
    expect(all.data.find((w) => w.id === String(sold._id)).lot).toMatchObject({ status: 'ended', price: 2600, sold: true });

    const selling = (await agent.get('/api/admin/artworks?status=sold').expect(200)).body;
    expect(selling.data.map((w) => w.id)).toEqual([String(sold._id)]);
    // the counts stay whole whatever the filter
    expect(selling.meta.counts.onShow).toBe(3);
    await agent.get('/api/admin/artworks?status=lost').expect(400);
  });

  it('asks for the auction to be cancelled before hiding a live lot, and hides ended lots from lists', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { artwork } = await createAuctionDoc({ artist, profile });
    const { agent } = await adminAgent();
    await agent.patch(`/api/admin/artworks/${artwork._id}`).send({ hidden: true, reason: 'Copied' }).expect(409);

    const { artwork: sold, auction } = await createAuctionDoc({ artist, profile, status: 'ended', endsInMs: -1000 });
    await agent.patch(`/api/admin/artworks/${sold._id}`).send({ hidden: true, reason: 'Copied' }).expect(200);
    const lots = await request(app).get('/api/auctions?status=ended').expect(200);
    expect(lots.body.data.map((a) => a.id)).not.toContain(String(auction._id));
    await request(app).get(`/api/auctions/${auction._id}`).expect(404);
  });
});

describe('payments', () => {
  it('refunds a sale in full through Razorpay and records it', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { payment, auction } = await paidSale({ artist, profile, buyer, price: 4000 });
    const { agent } = await adminAgent();

    await agent.post(`/api/admin/payments/${payment._id}/refund`).send({ amount: 5000, reason: 'Too much' }).expect(400);
    const res = await agent
      .post(`/api/admin/payments/${payment._id}/refund`)
      .send({ reason: 'Artwork was not delivered' })
      .expect(200);
    expect(razorpayStub.payments.refund).toHaveBeenCalledWith(
      payment.razorpayPaymentId,
      expect.objectContaining({ amount: 400000 })
    );
    expect(res.body.data.refund.amount).toBe(4000);

    expect((await Payment.findById(payment._id)).status).toBe('refunded');
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('refunded');
    await agent.post(`/api/admin/payments/${payment._id}/refund`).send({ reason: 'Twice' }).expect(409);
    expect(await AdminAction.countDocuments({ action: 'payment.refunded' })).toBe(1);

    const list = await agent.get('/api/admin/payments').expect(200);
    expect(list.body.meta.totals).toMatchObject({ paid: 4000, refunded: 4000 });
  });

  it('refunds part of a payment', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { payment } = await paidSale({ artist, profile, buyer, price: 4000 });
    const { agent } = await adminAgent();
    await agent.post(`/api/admin/payments/${payment._id}/refund`).send({ amount: 1500, reason: 'Frame damaged' }).expect(200);
    const after = await Payment.findById(payment._id);
    expect(after).toMatchObject({ status: 'partially_refunded', amountRefunded: 150000 });
  });
});

describe('messages', () => {
  it('marks contact messages handled and back', async () => {
    const message = await ContactMessage.create({
      name: 'Asha',
      email: 'asha@example.com',
      topic: 'general',
      message: 'Hello there, a question.',
    });
    const { agent } = await adminAgent();

    let list = await agent.get('/api/admin/messages').expect(200);
    expect(list.body.meta.open).toBe(1);
    await agent.patch(`/api/admin/messages/${message._id}`).send({ handled: true }).expect(200);
    list = await agent.get('/api/admin/messages?state=open').expect(200);
    expect(list.body.data).toHaveLength(0);
    list = await agent.get('/api/admin/messages?state=handled').expect(200);
    expect(list.body.data[0]).toMatchObject({ handledBy: 'Kavya Admin' });

    const log = await agent.get('/api/admin/log').expect(200);
    expect(log.body.data[0]).toMatchObject({ action: 'message.handled', admin: { name: 'Kavya Admin' } });
  });
});
