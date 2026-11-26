import { describe, expect, it, vi } from 'vitest';
import { Artwork, Auction, Bid, Notification } from '../src/models/index.js';
import { activateDueAuctions, closeDueAuctions } from '../src/services/auctionLifecycle.js';
import { registerNotificationListeners } from '../src/services/notificationListeners.js';
import { createAuctionDoc, createUser } from './helpers.js';

const HOUR = 60 * 60_000;

describe('auction lifecycle', () => {
  it('opens scheduled auctions once their start time passes', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { auction } = await createAuctionDoc({ artist, profile, status: 'scheduled', startedAgoMs: 1000 });

    expect(await activateDueAuctions()).toBe(1);
    expect((await Auction.findById(auction._id)).status).toBe('live');
  });

  it('closes due auctions, records the winner, sells the artwork and notifies people', async () => {
    registerNotificationListeners();

    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { user: rohan } = await createUser();
    const { auction, artwork } = await createAuctionDoc({ artist, profile, startedAgoMs: 2 * HOUR, endsInMs: -1000 });

    const winningBid = await Bid.create({ auction: auction._id, bidder: rohan._id, amount: 1500 });
    await Auction.updateOne(
      { _id: auction._id },
      { currentPrice: 1500, bidCount: 1, highestBid: winningBid._id, highestBidder: rohan._id }
    );

    expect(await closeDueAuctions()).toBe(1);

    const closed = await Auction.findById(auction._id);
    expect(closed.status).toBe('ended');
    expect(String(closed.winner)).toBe(String(rohan._id));
    expect(String(closed.winningBid)).toBe(String(winningBid._id));
    expect((await Artwork.findById(artwork._id)).status).toBe('sold');

    // Closing is idempotent
    expect(await closeDueAuctions()).toBe(0);

    await vi.waitFor(
      async () => {
        expect(await Notification.exists({ user: rohan._id, type: 'auction_won' })).toBeTruthy();
        expect(await Notification.exists({ user: artist._id, type: 'auction_sold' })).toBeTruthy();
      },
      { timeout: 5000, interval: 100 }
    );
  });

  it('returns unsold artworks to "available"', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { auction, artwork } = await createAuctionDoc({ artist, profile, startedAgoMs: 2 * HOUR, endsInMs: -1000 });

    await closeDueAuctions();

    const closed = await Auction.findById(auction._id);
    expect(closed.status).toBe('ended');
    expect(closed.winner).toBeNull();
    expect((await Artwork.findById(artwork._id)).status).toBe('available');
  });

  it('never closes an auction that is still running', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    await createAuctionDoc({ artist, profile, endsInMs: HOUR });

    expect(await closeDueAuctions()).toBe(0);
  });
});
