import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { Artwork, Auction } from '../src/models/index.js';
import { app, createAuctionDoc, createUser } from './helpers.js';

describe('artwork lists say whether a lot is open yet', () => {
  it('marks in-auction works as live or scheduled, and leaves other works alone', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { artwork: live } = await createAuctionDoc({ artist, profile, status: 'live' });
    const { artwork: soon } = await createAuctionDoc({
      artist,
      profile,
      status: 'scheduled',
      startedAgoMs: -60 * 60_000,
      endsInMs: 2 * 60 * 60_000,
    });
    const free = await Artwork.create({
      artist: artist._id,
      profile: profile._id,
      title: 'Not for auction yet',
      medium: 'digital-painting',
      images: [{ url: 'https://example.com/free.webp', width: 800, height: 1000 }],
    });

    const res = await request(app).get('/api/artworks').query({ artist: String(artist._id), limit: 10 });
    expect(res.status).toBe(200);
    const byId = Object.fromEntries(res.body.data.map((a) => [a.id, a]));

    expect(byId[live.id].auctionStatus).toBe('live');
    expect(byId[soon.id].auctionStatus).toBe('scheduled');
    expect(byId[free.id].auctionStatus).toBeUndefined();
    // the extra field never costs the work its public shape
    expect(byId[soon.id].profile.displayName).toBe(profile.displayName);
    expect(byId[soon.id]._id).toBeUndefined();
  });

  it('flags available works that were auctioned before, which can no longer be deleted', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { artwork: relisted, auction } = await createAuctionDoc({ artist, profile, status: 'live' });
    // the auction was cancelled and the work went back on the shelf
    await Auction.updateOne({ _id: auction._id }, { status: 'cancelled' });
    await Artwork.updateOne({ _id: relisted._id }, { status: 'available' });
    const fresh = await Artwork.create({
      artist: artist._id,
      profile: profile._id,
      title: 'Never auctioned',
      medium: 'digital-painting',
      images: [{ url: 'https://example.com/fresh.webp', width: 800, height: 1000 }],
    });

    const res = await request(app).get('/api/artworks').query({ artist: String(artist._id), limit: 10 });
    const byId = Object.fromEntries(res.body.data.map((a) => [a.id, a]));
    expect(byId[relisted.id].hasAuctionHistory).toBe(true);
    expect(byId[relisted.id].auctionStatus).toBeUndefined();
    expect(byId[fresh.id].hasAuctionHistory).toBeUndefined();
  });
});
