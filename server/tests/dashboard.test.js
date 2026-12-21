import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Artwork, Auction, Bid, Payment, User } from '../src/models/index.js';
import { app, PASSWORD, createUser, loginAgent, createAuctionDoc } from './helpers.js';

const HOUR = 60 * 60_000;

async function bid(auction, bidder, amount, at = new Date()) {
  return Bid.create({ auction: auction._id, bidder: bidder._id, amount, createdAt: at });
}

/** An ended lot won by `winner` at `price`, with its payment state. */
async function soldLot({ artist, profile, winner, price, paymentStatus = 'awaiting', startingPrice = 1000 }) {
  const { artwork, auction } = await createAuctionDoc({
    artist,
    profile,
    startingPrice,
    status: 'ended',
    startedAgoMs: 3 * HOUR,
    endsInMs: -HOUR,
  });
  await bid(auction, winner, price);
  auction.currentPrice = price;
  auction.bidCount = 1;
  auction.winner = winner._id;
  auction.highestBidder = winner._id;
  auction.endedAt = new Date(Date.now() - HOUR);
  auction.paymentStatus = paymentStatus;
  auction.paymentDueAt = new Date(Date.now() + 47 * HOUR);
  if (paymentStatus === 'paid') auction.paidAt = new Date();
  await auction.save();
  artwork.status = 'sold';
  await artwork.save();
  return { artwork, auction };
}

describe('collector dashboard', () => {
  it('sums where the collector stands and lists what needs them', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: me } = await createUser();
    const { user: rival } = await createUser();

    // live, I'm outbid, closes within the hour → needs attention
    const { auction: closing } = await createAuctionDoc({ artist, profile, endsInMs: HOUR });
    await bid(closing, me, 1000);
    await bid(closing, rival, 1100);
    await Auction.updateOne({ _id: closing._id }, { currentPrice: 1100, bidCount: 2, highestBidder: rival._id });

    // live, I lead, closes in three days → open but not urgent
    const { auction: leading } = await createAuctionDoc({ artist, profile, endsInMs: 72 * HOUR });
    await bid(leading, me, 1500);
    await Auction.updateOne({ _id: leading._id }, { currentPrice: 1500, bidCount: 1, highestBidder: me._id });

    // won and unpaid → a payment to make; won and paid → counted as spent
    await soldLot({ artist, profile, winner: me, price: 4000 });
    await soldLot({ artist, profile, winner: me, price: 2500, paymentStatus: 'paid' });

    const agent = await loginAgent(me);
    const res = await agent.get('/api/users/me/dashboard').expect(200);
    const data = res.body.data;

    expect(data.counts).toEqual({ joined: 4, leading: 1, outbid: 1, won: 2, awaitingPayment: 1, spent: 2500 });
    expect(data.attention.map((a) => a.kind)).toEqual(['payment', 'outbid']);
    expect(data.attention[0]).toMatchObject({ amount: 4000 });
    expect(data.attention[1]).toMatchObject({ auctionId: String(closing._id), currentPrice: 1100, myTopBid: 1000 });
    expect(data.open.map((o) => o.auctionId)).toEqual([String(closing._id), String(leading._id)]);
    expect(data.open[1]).toMatchObject({ state: 'leading', myTopBid: 1500 });
    expect(data.recentBids).toHaveLength(4);
  });

  it('is for collectors only', async () => {
    const { user: artist } = await createUser({ role: 'artist' });
    const agent = await loginAgent(artist);
    await agent.get('/api/users/me/dashboard').expect(403);
    await request(app).get('/api/users/me/dashboard').expect(401);
  });

  it('lists purchases with payment state, refunds and totals', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: me } = await createUser();
    const { auction: due } = await soldLot({ artist, profile, winner: me, price: 3000 });
    const { auction: paid, artwork } = await soldLot({ artist, profile, winner: me, price: 5000, paymentStatus: 'paid' });
    await Payment.create({
      auction: paid._id,
      artwork: artwork._id,
      buyer: me._id,
      seller: artist._id,
      amount: 500_000,
      razorpayOrderId: 'order_Dash1',
      status: 'partially_refunded',
      method: 'upi',
      amountRefunded: 50_000,
    });
    // someone else's win never shows
    const { user: other } = await createUser();
    await soldLot({ artist, profile, winner: other, price: 9000 });

    const agent = await loginAgent(me);
    const res = await agent.get('/api/users/me/purchases').expect(200);

    expect(res.body.data.map((p) => p.id).sort()).toEqual([String(due._id), String(paid._id)].sort());
    const paidRow = res.body.data.find((p) => p.id === String(paid._id));
    expect(paidRow).toMatchObject({ paymentStatus: 'paid', refunded: 500, method: 'upi', price: 5000 });
    expect(paidRow.artist).toMatchObject({ name: profile.displayName });
    expect(res.body.meta.totals).toEqual({ won: 2, spent: 4500, awaiting: 3000, awaitingCount: 1 });
  });
});

describe('hidden works on the dashboards', () => {
  it('stay named for their buyer and artist, and anonymous to other bidders', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: me } = await createUser();
    const { user: rival } = await createUser();
    const { artwork, auction } = await soldLot({ artist, profile, winner: me, price: 4000 });
    await bid(auction, rival, 3000, new Date(Date.now() - 2 * HOUR));
    await Artwork.updateOne({ _id: artwork._id }, { hidden: true, hiddenReason: 'Ownership query' });
    await Auction.updateOne({ _id: auction._id }, { artworkHidden: true });

    // the buyer still sees what they won, by name, with a way to pay
    const buyer = await loginAgent(me);
    const purchases = (await buyer.get('/api/users/me/purchases').expect(200)).body.data;
    expect(purchases[0]).toMatchObject({ title: artwork.title });
    const mine = (await buyer.get('/api/users/me/dashboard').expect(200)).body.data;
    expect(mine.attention[0]).toMatchObject({ kind: 'payment', title: artwork.title });
    expect(mine.recentBids[0]).toMatchObject({ title: artwork.title, hidden: false });

    // another bidder gets neither its name nor a link to a page they can't open
    const other = await loginAgent(rival);
    const theirs = (await other.get('/api/users/me/dashboard').expect(200)).body.data;
    expect(theirs.recentBids[0]).toMatchObject({ title: 'Hidden artwork', hidden: true });

    // the artist counts it in their own numbers; the public profile still leaves it out
    const studio = await loginAgent(artist);
    const own = (await studio.get('/api/artists/me').expect(200)).body.data;
    expect(own.stats).toMatchObject({ artworks: 1, sold: 1 });
    const insights = (await studio.get('/api/artists/me/insights').expect(200)).body.data;
    expect(insights.topWorks.map((w) => w.title)).toContain(artwork.title);
    const shown = (await request(app).get(`/api/artists/${profile.slug}`).expect(200)).body.data;
    expect(shown.stats).toMatchObject({ artworks: 0, sold: 0 });
  });
});

describe('artist dashboard', () => {
  it('flags closing lots, unpaid wins, hidden and idle works', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser({ name: 'Asha Buyer' });

    const { auction: closing } = await createAuctionDoc({ artist, profile, endsInMs: 2 * HOUR });
    await createAuctionDoc({ artist, profile, status: 'scheduled', startedAgoMs: -HOUR, endsInMs: 48 * HOUR });
    await soldLot({ artist, profile, winner: buyer, price: 6000 });
    await Artwork.create({
      artist: artist._id,
      profile: profile._id,
      title: 'Quiet harbour',
      medium: 'painting',
      images: [{ url: 'https://example.com/a.webp', width: 800, height: 600 }],
      status: 'available',
    });
    await Artwork.create({
      artist: artist._id,
      profile: profile._id,
      title: 'Taken down',
      medium: 'painting',
      images: [{ url: 'https://example.com/b.webp', width: 800, height: 600 }],
      status: 'available',
      hidden: true,
      hiddenReason: 'Image rights',
    });

    const agent = await loginAgent(artist);
    const res = await agent.get('/api/artists/me/dashboard').expect(200);
    const { attention, onBlock, onBlockTotal } = res.body.data;

    expect(attention.map((a) => a.kind)).toEqual(['ending', 'awaiting', 'hidden', 'idle']);
    expect(attention[0].auctionId).toBe(String(closing._id));
    expect(attention[1]).toMatchObject({ amount: 6000, buyer: 'Asha Buyer' });
    expect(attention[2]).toMatchObject({ title: 'Taken down', reason: 'Image rights' });
    expect(attention[3]).toMatchObject({ count: 1, works: [{ title: 'Quiet harbour' }] });
    expect(onBlockTotal).toBe(2);
    expect(onBlock[0].status).toBe('live');
  });

  it('totals earnings net of refunds and filters by payment state', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: buyer } = await createUser();
    const { auction: paid, artwork } = await soldLot({ artist, profile, winner: buyer, price: 8000, paymentStatus: 'paid' });
    await Payment.create({
      auction: paid._id,
      artwork: artwork._id,
      buyer: buyer._id,
      seller: artist._id,
      amount: 800_000,
      razorpayOrderId: 'order_Dash2',
      status: 'partially_refunded',
      amountRefunded: 100_000,
    });
    await soldLot({ artist, profile, winner: buyer, price: 3000 });
    const { auction: refunded, artwork: refundedWork } = await soldLot({
      artist,
      profile,
      winner: buyer,
      price: 2000,
      paymentStatus: 'refunded',
    });
    await Payment.create({
      auction: refunded._id,
      artwork: refundedWork._id,
      buyer: buyer._id,
      seller: artist._id,
      amount: 200_000,
      razorpayOrderId: 'order_Dash3',
      status: 'refunded',
      amountRefunded: 200_000,
    });

    const agent = await loginAgent(artist);
    const all = await agent.get('/api/artists/me/earnings').expect(200);
    expect(all.body.meta.total).toBe(3);
    expect(all.body.meta.totals).toEqual({
      received: 7000,
      paidCount: 1,
      awaiting: 3000,
      awaitingCount: 1,
      refunded: 3000,
      refundedCount: 1,
    });
    const paidRow = all.body.data.find((r) => r.id === String(paid._id));
    expect(paidRow).toMatchObject({ net: 7000, refunded: 1000 });

    const awaiting = await agent.get('/api/artists/me/earnings?status=awaiting').expect(200);
    expect(awaiting.body.data).toHaveLength(1);
    expect(awaiting.body.data[0]).toMatchObject({ paymentStatus: 'awaiting', price: 3000 });
  });

  it('works out insights from bids and finished auctions', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: a } = await createUser();
    const { user: b } = await createUser();

    const { auction: live } = await createAuctionDoc({ artist, profile });
    await bid(live, a, 1000);
    await bid(live, b, 1100);
    await bid(live, a, 1200, new Date(Date.now() - 3 * 24 * HOUR));
    await Auction.updateOne({ _id: live._id }, { bidCount: 3, currentPrice: 1200 });

    await soldLot({ artist, profile, winner: b, price: 1500, startingPrice: 1000 }); // +50%
    // ended with no buyer
    await createAuctionDoc({ artist, profile, status: 'ended', startedAgoMs: 3 * HOUR, endsInMs: -HOUR });

    const agent = await loginAgent(artist);
    const { body } = await agent.get('/api/artists/me/insights').expect(200);

    expect(body.data.bidsByDay).toHaveLength(30);
    expect(body.data.bidsInPeriod).toBe(4);
    expect(body.data.bidsByDay.at(-1).bids).toBe(3);
    expect(body.data.bidders).toBe(2);
    expect(body.data).toMatchObject({ finished: 2, sellThrough: 50, uplift: 50, avgBids: 0.5 });
    expect(body.data.topWorks[0]).toMatchObject({ bids: 3 });
  });

  it('is for artists only', async () => {
    const { user } = await createUser();
    const agent = await loginAgent(user);
    await agent.get('/api/artists/me/dashboard').expect(403);
    await agent.get('/api/artists/me/earnings').expect(403);
    await agent.get('/api/artists/me/insights').expect(403);
  });
});

describe('account', () => {
  it('changes the password and signs other devices out', async () => {
    const { user } = await createUser();
    const here = await loginAgent(user);
    const elsewhere = await loginAgent(user);

    const wrong = await here
      .post('/api/auth/password')
      .send({ currentPassword: 'nope-123', newPassword: 'Brand new 42' })
      .expect(400);
    expect(wrong.body.error.details[0]).toMatchObject({ field: 'currentPassword' });

    const same = await here.post('/api/auth/password').send({ currentPassword: PASSWORD, newPassword: PASSWORD }).expect(400);
    expect(same.body.error.details[0]).toMatchObject({ field: 'newPassword' });

    // tokens carry whole seconds: make sure the old sessions are from an earlier second
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await here.post('/api/auth/password').send({ currentPassword: PASSWORD, newPassword: 'Brand new 42' }).expect(200);

    await here.get('/api/auth/me').expect(200);
    const signedOut = await elsewhere.get('/api/auth/me').expect(401);
    expect(signedOut.body.error.message).toMatch(/password was changed/i);

    await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD }).expect(401);
    await request(app).post('/api/auth/login').send({ email: user.email, password: 'Brand new 42' }).expect(200);
    expect((await User.findById(user._id)).passwordChangedAt).toBeInstanceOf(Date);
  });

  it('lets a collector set and remove their own picture, but not an artist', async () => {
    const { user } = await createUser();
    const agent = await loginAgent(user);
    const png = await import('sharp').then(({ default: sharp }) =>
      sharp({ create: { width: 64, height: 64, channels: 3, background: '#a8843a' } }).png().toBuffer()
    );

    const set = await agent.put('/api/users/me/avatar').attach('image', png, 'me.png').expect(200);
    expect(set.body.data.user.avatarUrl).toBeTruthy();
    expect(set.body.data.user.avatarPublicId).toBeUndefined();

    const cleared = await agent.delete('/api/users/me/avatar').expect(200);
    expect(cleared.body.data.user.avatarUrl).toBe('');

    const { user: artist } = await createUser({ role: 'artist' });
    const artistAgent = await loginAgent(artist);
    await artistAgent.put('/api/users/me/avatar').attach('image', png, 'me.png').expect(403);
  });
});
