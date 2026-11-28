import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, createAuctionDoc, createUser, loginAgent } from './helpers.js';

async function setup() {
  const { user: artist, profile } = await createUser({ role: 'artist' });
  const { auction } = await createAuctionDoc({ artist, profile, startingPrice: 1000, minIncrement: 100 });
  const { auction: other } = await createAuctionDoc({ artist, profile, startingPrice: 1000, minIncrement: 100 });
  const { user: rohan } = await createUser({ name: 'Rohan Shah' });
  const { user: aisha } = await createUser({ name: 'Aisha Khan' });
  const rohanAgent = await loginAgent(rohan);
  const aishaAgent = await loginAgent(aisha);
  return { auction, other, rohan, aisha, rohanAgent, aishaAgent };
}

// Display names are public by design; emails and account ids must never leave the server
const leaks = (body, users) => {
  const text = JSON.stringify(body);
  return users.filter((u) => text.includes(String(u._id)) || text.includes(u.email));
};

describe('bidder identity', () => {
  it('shows bidders by display name but never exposes emails or user ids', async () => {
    const { auction, rohan, aisha, rohanAgent, aishaAgent } = await setup();
    await rohanAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1000 }).expect(201);
    await aishaAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1100 }).expect(201);

    const detail = await request(app).get(`/api/auctions/${auction._id}`).expect(200);
    const bids = await request(app).get(`/api/auctions/${auction._id}/bids`).expect(200);
    const list = await request(app).get('/api/auctions?status=live').expect(200);

    for (const res of [detail, bids, list]) expect(leaks(res.body, [rohan, aisha])).toEqual([]);

    expect(detail.body.data.highestBidder.name).toBe('Aisha Khan');
    expect(detail.body.data.highestBidder.id).toMatch(/^b_[0-9a-f]{12}$/);
    expect(detail.body.data.viewerBidderId).toBeNull();
    expect(bids.body.data.map((b) => b.bidder.name)).toEqual(['Aisha Khan', 'Rohan Shah']);
    const listed = list.body.data.find((a) => a.id === String(auction._id));
    expect(listed.highestBidder.name).toBe('Aisha Khan');
  });

  it('names the winner when the auction closes', async () => {
    const { auction, aishaAgent } = await setup();
    await aishaAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1000 }).expect(201);
    const { Auction } = await import('../src/models/index.js');
    await Auction.updateOne({ _id: auction._id }, { $set: { endTime: new Date(Date.now() - 1000) } });
    const ended = await request(app).get(`/api/auctions/${auction._id}`).expect(200);
    expect(ended.body.data.status).toBe('ended');
    expect(ended.body.data.winner.name).toBe('Aisha Khan');
  });

  it('lets a signed-in collector recognise their own bidder id', async () => {
    const { auction, rohanAgent, aishaAgent } = await setup();
    const placed = await rohanAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1000 }).expect(201);
    expect(placed.body.data.auction.viewerBidderId).toBe(placed.body.data.auction.highestBidder.id);

    const asRohan = await rohanAgent.get(`/api/auctions/${auction._id}`).expect(200);
    expect(asRohan.body.data.viewerBidderId).toBe(asRohan.body.data.highestBidder.id);

    const asAisha = await aishaAgent.get(`/api/auctions/${auction._id}`).expect(200);
    expect(asAisha.body.data.viewerBidderId).not.toBe(asAisha.body.data.highestBidder.id);

    const history = await rohanAgent.get(`/api/auctions/${auction._id}/bids`).expect(200);
    expect(history.body.meta.viewerBidderId).toBe(asRohan.body.data.viewerBidderId);
  });

  it('keeps the bidder id stable within an auction but different across auctions', async () => {
    const { auction, other, rohanAgent } = await setup();
    await rohanAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1000 }).expect(201);
    await rohanAgent.post(`/api/auctions/${other._id}/bids`).send({ amount: 1000 }).expect(201);

    const a = (await request(app).get(`/api/auctions/${auction._id}`)).body.data.highestBidder.id;
    const aAgain = (await request(app).get(`/api/auctions/${auction._id}/bids`)).body.data[0].bidder.id;
    const b = (await request(app).get(`/api/auctions/${other._id}`)).body.data.highestBidder.id;

    expect(aAgain).toBe(a);
    expect(b).not.toBe(a); // can't follow one collector from auction to auction
  });

  it('shows my bids with my own bidder id for live matching', async () => {
    const { auction, rohanAgent } = await setup();
    await rohanAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1000 }).expect(201);
    const mine = await rohanAgent.get('/api/users/me/bids').expect(200);
    const row = mine.body.data[0];
    expect(row.state).toBe('leading');
    expect(row.auction.viewerBidderId).toBe(row.auction.highestBidder.id);
    expect(row.auction.highestBidder.name).toBe('Rohan Shah');
  });
});
