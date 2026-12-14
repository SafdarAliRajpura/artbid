import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('../src/services/email.service.js', () => ({ sendEmail: vi.fn(async () => ({ sent: true })) }));

const { sendEmail } = await import('../src/services/email.service.js');
const { AdminAction, ArtistProfile, Artwork, Auction, Bid, Notification, Payment, User } = await import('../src/models/index.js');
const { markPaid, setRazorpayClient } = await import('../src/services/payment.service.js');
const { sendDueReminders } = await import('../src/services/paymentReminders.js');
const { csvCell } = await import('../src/services/adminExport.service.js');
const { app, createAuctionDoc, createUser, loginAgent } = await import('./helpers.js');

const razorpayStub = {
  payments: { refund: vi.fn(async (_id, opts) => ({ id: `rfnd_Late${Date.now()}`, amount: opts.amount, status: 'processed' })) },
};
beforeEach(() => {
  sendEmail.mockClear();
  setRazorpayClient(razorpayStub);
  razorpayStub.payments.refund.mockClear();
});
afterAll(() => setRazorpayClient(null));

async function adminAgent() {
  const { user } = await createUser({ role: 'admin', name: 'Kavya Admin' });
  return { admin: user, agent: await loginAgent(user) };
}

/** An ended lot won by `winner`, unpaid; `bids` = [[bidder, amount], …] (the last is the winning one). */
async function wonLot({ artist, profile, bids, dueInMs = -3600_000, endedAgoMs = 2 * 86_400_000 }) {
  const { auction, artwork } = await createAuctionDoc({
    artist,
    profile,
    status: 'ended',
    startedAgoMs: endedAgoMs + 3 * 86_400_000,
    endsInMs: -endedAgoMs,
  });
  const docs = await Bid.insertMany(
    bids.map(([bidder, amount], i) => ({
      auction: auction._id,
      bidder: bidder._id,
      amount,
      createdAt: new Date(Date.now() - endedAgoMs - (bids.length - i) * 60_000),
    }))
  );
  const top = docs.at(-1);
  await Auction.updateOne(
    { _id: auction._id },
    {
      $set: {
        winner: top.bidder,
        winningBid: top._id,
        highestBidder: top.bidder,
        highestBid: top._id,
        currentPrice: top.amount,
        bidCount: docs.length,
        endedAt: new Date(Date.now() - endedAgoMs),
        paymentStatus: 'awaiting',
        paymentDueAt: new Date(Date.now() + dueInMs),
      },
    }
  );
  await Artwork.updateOne({ _id: artwork._id }, { $set: { status: 'sold' } });
  return { auction: await Auction.findById(auction._id), artwork };
}

describe('admin detail panels and search', () => {
  it('shows everything about a user, an auction and a payment, to admins only', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist', name: 'Meera Artist' });
    const { user: buyer } = await createUser({ name: 'Rohan Buyer' });
    const { auction } = await wonLot({ artist, profile, bids: [[buyer, 1000]] });
    const payment = await Payment.create({
      auction: auction._id,
      artwork: auction.artwork,
      buyer: buyer._id,
      seller: artist._id,
      amount: 100000,
      razorpayOrderId: 'order_Detail1',
      status: 'failed',
    });

    const collectorAgent = await loginAgent(buyer);
    await collectorAgent.get(`/api/admin/users/${buyer._id}`).expect(403);

    const { agent } = await adminAgent();
    const u = (await agent.get(`/api/admin/users/${buyer._id}`).expect(200)).body.data;
    expect(u).toMatchObject({ name: 'Rohan Buyer', stats: { bids: 1, wins: 1 } });
    expect(u.wins[0]).toMatchObject({ overdue: true, paymentStatus: 'awaiting' });

    const a = (await agent.get(`/api/admin/auctions/${auction._id}`).expect(200)).body.data;
    expect(a.bids).toEqual([expect.objectContaining({ bidder: 'Rohan Buyer', amount: 1000 })]);
    expect(a).toMatchObject({ overdue: true, runnerUp: null, winner: { name: 'Rohan Buyer' } });

    const p = (await agent.get(`/api/admin/payments/${payment._id}`).expect(200)).body.data;
    expect(p).toMatchObject({ status: 'failed', orderId: 'order_Detail1', buyer: { name: 'Rohan Buyer' } });
  });

  it('searches users, artworks, auctions and payments', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist', name: 'Zoya Painter' });
    const { artwork } = await createAuctionDoc({ artist, profile });
    await Artwork.updateOne({ _id: artwork._id }, { $set: { title: 'Glass Peacock' } });
    await Payment.create({
      auction: artwork._id,
      artwork: artwork._id,
      buyer: artist._id,
      seller: artist._id,
      amount: 50000,
      razorpayOrderId: 'order_FindMe42',
      razorpayPaymentId: 'pay_FindMe42',
      status: 'paid',
      paidAt: new Date(),
    });

    const { agent } = await adminAgent();
    let r = (await agent.get('/api/admin/search?q=zoya').expect(200)).body.data;
    expect(r.users.map((x) => x.name)).toContain('Zoya Painter');
    r = (await agent.get('/api/admin/search?q=peacock').expect(200)).body.data;
    expect(r.artworks[0].title).toBe('Glass Peacock');
    expect(r.auctions[0].title).toBe('Glass Peacock');
    r = (await agent.get('/api/admin/search?q=pay_FindMe').expect(200)).body.data;
    expect(r.payments[0].reference).toBe('pay_FindMe42');
    r = (await agent.get('/api/admin/search?q=refund').expect(200)).body.data;
    expect(r.pages.map((x) => x.label)).toContain('Payments');
    await agent.get('/api/admin/search?q=a').expect(400);
  });
});

describe('verified artists', () => {
  it('grants and removes the tick, tells the artist and logs it', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist', name: 'Arjun Maker' });
    const { agent } = await adminAgent();
    await agent
      .patch(`/api/admin/artists/${profile._id}`)
      .send({ verified: true, reason: 'Checked their portfolio' })
      .expect(200);
    expect((await ArtistProfile.findById(profile._id)).isVerified).toBe(true);
    expect(await Notification.exists({ user: artist._id, title: /verified artist/ })).toBeTruthy();
    expect(await AdminAction.countDocuments({ action: 'artist.verified' })).toBe(1);
    await agent.patch(`/api/admin/artists/${profile._id}`).send({ verified: true, reason: 'again' }).expect(409);
    await agent.patch(`/api/admin/artists/${profile._id}`).send({ verified: false, reason: 'Copied work found' }).expect(200);
  });
});

describe('homepage curation and announcements', () => {
  it('features a lot, picks the artist of the week and pins works; invalid picks drop out', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { auction, artwork } = await createAuctionDoc({ artist, profile });
    const { agent } = await adminAgent();

    const body = {
      featuredAuctionId: String(auction._id),
      spotlightProfileId: String(profile._id),
      pinnedArtworkIds: [String(artwork._id)],
    };
    await agent.put('/api/admin/site/curation').send(body).expect(200);
    let pub = (await request(app).get('/api/site').expect(200)).body.data;
    expect(pub.curation).toEqual({
      featuredAuctionId: String(auction._id),
      spotlightSlug: profile.slug,
      pinnedArtworkIds: [String(artwork._id)],
    });

    // the lot ends and the work is hidden: the homepage goes back to choosing by itself
    await Auction.updateOne({ _id: auction._id }, { $set: { status: 'ended' } });
    await Artwork.updateOne({ _id: artwork._id }, { $set: { hidden: true } });
    pub = (await request(app).get('/api/site').expect(200)).body.data;
    expect(pub.curation).toMatchObject({ featuredAuctionId: null, pinnedArtworkIds: [] });

    // only live or upcoming lots can be featured
    await agent.put('/api/admin/site/curation').send(body).expect(400);
  });

  it('posts a banner (now or scheduled) and removes it', async () => {
    const { agent } = await adminAgent();
    await agent
      .put('/api/admin/site/announcement')
      .send({ text: 'New exhibition opens Friday', link: '/exhibitions', tone: 'celebrate' })
      .expect(200);
    let pub = (await request(app).get('/api/site').expect(200)).body.data;
    expect(pub.announcement).toMatchObject({
      text: 'New exhibition opens Friday',
      link: '/exhibitions',
      tone: 'celebrate',
      key: expect.any(String),
    });

    const later = new Date(Date.now() + 86_400_000).toISOString();
    const site = (
      await agent.put('/api/admin/site/announcement').send({ text: 'Maintenance tonight', startsAt: later }).expect(200)
    ).body.data;
    expect(site.announcement.state).toBe('scheduled');
    pub = (await request(app).get('/api/site').expect(200)).body.data;
    expect(pub.announcement).toBeNull();

    await agent.put('/api/admin/site/announcement').send({ text: 'Bad link', link: 'javascript:alert(1)' }).expect(400);
    await agent.delete('/api/admin/site/announcement').expect(200);
    await agent.delete('/api/admin/site/announcement').expect(409);
  });
});

describe('unpaid lots', () => {
  it('sends the automatic reminder once, a day after winning', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    await wonLot({ artist, profile, bids: [[buyer, 2000]], dueInMs: 20 * 3600_000, endedAgoMs: 26 * 3600_000 });
    await wonLot({ artist, profile, bids: [[buyer, 3000]], dueInMs: 40 * 3600_000, endedAgoMs: 3 * 3600_000 }); // too soon
    await wonLot({ artist, profile, bids: [[buyer, 4000]], dueInMs: -5 * 86_400_000, endedAgoMs: 7 * 86_400_000 }); // too old: left to an admin

    expect(await sendDueReminders()).toBe(1);
    expect(await sendDueReminders()).toBe(0);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0][0].subject).toMatch(/Reminder: pay/);
  });

  it('lets an admin remind a winner', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { auction } = await wonLot({ artist, profile, bids: [[buyer, 2000]] });
    const { agent } = await adminAgent();
    const res = await agent.post(`/api/admin/auctions/${auction._id}/remind`).expect(200);
    expect(res.body.data.remindersSent).toBe(1);
    expect((await agent.post('/api/admin/auctions/remind-overdue').expect(200)).body.data.sent).toBe(1);
  });

  it('passes an overdue lot to the runner-up, and refunds a late payment from the first winner', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: first } = await createUser({ name: 'Slow Payer' });
    const { user: second } = await createUser({ name: 'Keen Collector' });
    const { auction } = await wonLot({
      artist,
      profile,
      bids: [
        [second, 1000],
        [first, 1500],
      ],
    });
    const oldOrder = await Payment.create({
      auction: auction._id,
      artwork: auction.artwork,
      buyer: first._id,
      seller: artist._id,
      amount: 150000,
      razorpayOrderId: 'order_SlowPayer',
      openOrderFor: auction._id,
    });
    const { agent } = await adminAgent();

    const res = await agent
      .post(`/api/admin/auctions/${auction._id}/runner-up`)
      .send({ reason: 'Winner did not pay in 48 hours' })
      .expect(200);
    expect(res.body.data).toMatchObject({ winner: 'Keen Collector', currentPrice: 1000 });
    const after = await Auction.findById(auction._id);
    expect(String(after.winner)).toBe(String(second._id));
    expect(after.passedOver.map(String)).toEqual([String(first._id)]);
    expect(after.paymentDueAt.getTime()).toBeGreaterThan(Date.now());
    expect((await Payment.findById(oldOrder._id)).openOrderFor).toBeNull();
    expect(sendEmail.mock.calls.some(([m]) => /can be yours/.test(m.subject))).toBe(true);

    // the slow payer's checkout completes anyway: it doesn't settle the lot, and is refunded
    await markPaid({ orderId: 'order_SlowPayer', paymentId: 'pay_SlowLate1', by: 'webhook' });
    expect((await Auction.findById(auction._id)).paymentStatus).toBe('awaiting');
    expect(razorpayStub.payments.refund).toHaveBeenCalledWith('pay_SlowLate1', expect.objectContaining({ amount: 150000 }));

    // nobody left to offer it to
    await Auction.updateOne({ _id: auction._id }, { $set: { paymentDueAt: new Date(Date.now() - 1000) } });
    await agent.post(`/api/admin/auctions/${auction._id}/runner-up`).send({ reason: 'Again' }).expect(409);
  });

  it("won't pass a lot on before the payment window closes", async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const [{ user: a }, { user: b }] = [await createUser(), await createUser()];
    const { auction } = await wonLot({
      artist,
      profile,
      bids: [
        [a, 1000],
        [b, 1500],
      ],
      dueInMs: 3600_000,
    });
    const { agent } = await adminAgent();
    await agent.post(`/api/admin/auctions/${auction._id}/runner-up`).send({ reason: 'Too early' }).expect(409);
    const list = (await agent.get('/api/admin/auctions?overdue=true').expect(200)).body;
    expect(list.data).toHaveLength(0);
  });
});

describe('export and health', () => {
  it('neutralises spreadsheet formulas in CSV cells', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+91 98765')).toBe("'+91 98765");
    expect(csvCell('Plain, with comma')).toBe('"Plain, with comma"');
    expect(csvCell(null)).toBe('');
  });

  it('downloads users as CSV, admins only', async () => {
    await User.create({ name: '=cmd|calc', email: 'evil@test.dev', passwordHash: 'x'.repeat(20), role: 'bidder' });
    const { agent } = await adminAgent();
    const res = await agent.get('/api/admin/export/users?role=bidder').expect(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/artbid-users-\d{4}-\d{2}-\d{2}\.csv/);
    expect(res.text).toContain("'=cmd|calc");
    expect(res.text).not.toContain('Kavya Admin'); // filtered to collectors
    await request(app).get('/api/admin/export/users').expect(401);
    await agent.get('/api/admin/export/secrets').expect(400);
  });

  it('exports follow the page filters: verified artists and lot search', async () => {
    const ticked = await createUser({ role: 'artist', name: 'Ticked Painter' });
    await createUser({ role: 'artist', name: 'Unticked Painter' });
    await ArtistProfile.updateOne({ _id: ticked.profile._id }, { isVerified: true });
    const { agent } = await adminAgent();

    const verified = (await agent.get('/api/admin/export/users?role=artist&verified=true').expect(200)).text;
    expect(verified).toContain('Ticked Painter');
    expect(verified).not.toContain('Unticked Painter');
    const unverified = (await agent.get('/api/admin/export/users?verified=false').expect(200)).text;
    expect(unverified).toContain('Unticked Painter');
    expect(unverified).not.toContain('Ticked Painter');

    const harbour = await createAuctionDoc({ artist: ticked.user, profile: ticked.profile });
    await Artwork.updateOne({ _id: harbour.artwork._id }, { title: 'Sunlit harbour' });
    const other = await createAuctionDoc({ artist: ticked.user, profile: ticked.profile });
    await Artwork.updateOne({ _id: other.artwork._id }, { title: 'Night market' });
    const lots = (await agent.get('/api/admin/export/auctions?q=harbour').expect(200)).text;
    expect(lots).toContain('Sunlit harbour');
    expect(lots).not.toContain('Night market');
  });

  it('reports system health', async () => {
    const { agent } = await adminAgent();
    const h = (await agent.get('/api/admin/health').expect(200)).body.data;
    expect(h.database).toMatchObject({ ok: true, state: 'connected' });
    expect(h.api.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(h.payments).toHaveProperty('recentWebhooks');
  });
});

describe('admin accounts stay private', () => {
  it('never lists, finds, opens or exports an admin account', async () => {
    const { agent, admin } = await adminAgent();
    await createUser({ name: 'Visible Collector' });

    const list = (await agent.get('/api/admin/users').expect(200)).body;
    expect(list.data.map((u) => u.name)).toEqual(['Visible Collector']);
    expect(list.meta.counts.admin).toBeUndefined();
    await agent.get('/api/admin/users?role=admin').expect(400);

    const found = (await agent.get('/api/admin/search?q=Kavya').expect(200)).body.data;
    expect(found.users).toHaveLength(0);
    await agent.get(`/api/admin/users/${admin._id}`).expect(404);

    const csv = await agent.get('/api/admin/export/users').expect(200);
    expect(csv.text).toContain('Visible Collector');
    expect(csv.text).not.toContain('Kavya Admin');
  });
});
