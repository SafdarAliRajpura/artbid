import { describe, expect, it } from 'vitest';
import { Auction, Bid } from '../src/models/index.js';
import { createAuctionDoc, createUser, loginAgent } from './helpers.js';

async function setup(auctionOptions = {}) {
  const { user: artist, profile } = await createUser({ role: 'artist' });
  const { user: rohan } = await createUser();
  const { user: aisha } = await createUser();
  const { auction } = await createAuctionDoc({ artist, profile, ...auctionOptions });

  return {
    auction,
    rohan: await loginAgent(rohan),
    aisha: await loginAgent(aisha),
    artist: await loginAgent(artist),
  };
}

const bid = (agent, auctionId, amount) => agent.post(`/api/auctions/${auctionId}/bids`).send({ amount });

describe('bidding engine', () => {
  it('accepts a first bid at the starting price', async () => {
    const { rohan, auction } = await setup();
    const res = await bid(rohan, auction.id, 1000);

    expect(res.status).toBe(201);
    expect(res.body.data.auction).toMatchObject({ currentPrice: 1000, nextMinBid: 1100, bidCount: 1 });
  });

  it('rejects a bid below the next minimum', async () => {
    const { rohan, aisha, auction } = await setup();
    await bid(rohan, auction.id, 1000);

    const res = await bid(aisha, auction.id, 1050);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/at least/);
  });

  it('stops the highest bidder from outbidding themselves', async () => {
    const { rohan, auction } = await setup();
    await bid(rohan, auction.id, 1000);

    const res = await bid(rohan, auction.id, 1100);
    expect(res.status).toBe(409);
  });

  it('does not let artists bid', async () => {
    const { artist, auction } = await setup();
    expect((await bid(artist, auction.id, 1000)).status).toBe(403);
  });

  it('rejects bids once the auction has ended', async () => {
    const { rohan, auction } = await setup({ startedAgoMs: 2 * 60 * 60_000, endsInMs: -1000 });
    expect((await bid(rohan, auction.id, 1000)).status).toBe(409);
  });

  it('extends the auction when a bid lands in the final minute (anti-sniping)', async () => {
    const { rohan, auction } = await setup({ endsInMs: 30_000 });
    const res = await bid(rohan, auction.id, 1000);

    expect(res.status).toBe(201);
    expect(res.body.data.auction.extended).toBe(true);
    expect(new Date(res.body.data.auction.endTime).getTime()).toBeGreaterThan(Date.now() + 55_000);
  });

  it('stays consistent when many identical bids arrive at once', async () => {
    const { rohan, aisha, auction } = await setup();
    const amounts = Array.from({ length: 8 }, (_, k) => 1000 + k * 100);

    const results = await Promise.all(
      [rohan, aisha].flatMap((agent) => amounts.map((amount) => bid(agent, auction.id, amount)))
    );

    const accepted = results.filter((r) => r.status === 201).length;
    const fresh = await Auction.findById(auction._id);
    const bids = await Bid.find({ auction: auction._id }).sort({ amount: 1 });

    expect(results.every((r) => [201, 400, 409].includes(r.status))).toBe(true);
    expect(accepted).toBeGreaterThan(0);
    expect(bids).toHaveLength(accepted);
    expect(new Set(bids.map((b) => b.amount)).size).toBe(bids.length);
    expect(fresh.bidCount).toBe(bids.length);
    expect(fresh.currentPrice).toBe(bids.at(-1).amount);
    expect(String(fresh.highestBidder)).toBe(String(bids.at(-1).bidder));

    bids.forEach((current, i) => {
      if (i === 0) return;
      expect(current.amount - bids[i - 1].amount).toBeGreaterThanOrEqual(100);
      expect(String(current.bidder)).not.toBe(String(bids[i - 1].bidder));
    });
  });
});
