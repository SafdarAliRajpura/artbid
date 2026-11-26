import request from 'supertest';
import { createApp } from '../src/app.js';
import { ArtistProfile, Artwork, Auction, User } from '../src/models/index.js';

export const PASSWORD = 'Password@123';
export const app = createApp();

let counter = 0;

export async function createUser({ role = 'bidder', name } = {}) {
  counter += 1;
  const user = await User.create({
    name: name ?? `Test ${role === 'artist' ? 'Artist' : 'Collector'} ${counter}`,
    email: `${role}${counter}@test.dev`,
    role,
    passwordHash: await User.hashPassword(PASSWORD),
  });
  const profile = role === 'artist' ? await ArtistProfile.create({ user: user._id, displayName: user.name }) : null;
  return { user, profile };
}

/** Supertest agent that keeps the auth cookie between requests. */
export async function loginAgent(user) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`Login failed for ${user.email}: ${res.status}`);
  return agent;
}

/** Inserts an auction directly (bypasses API time validation so tests can use past dates). */
export async function createAuctionDoc({
  artist,
  profile,
  startingPrice = 1000,
  minIncrement = 100,
  startedAgoMs = 60_000,
  endsInMs = 60 * 60_000,
  status = 'live',
}) {
  const artwork = await Artwork.create({
    artist: artist._id,
    profile: profile._id,
    title: `Test piece ${Date.now()}`,
    medium: 'digital-painting',
    images: [{ url: 'https://example.com/piece.webp', width: 800, height: 1000 }],
    status: 'in_auction',
  });

  const now = Date.now();
  const auction = await Auction.create({
    artwork: artwork._id,
    artist: artist._id,
    profile: profile._id,
    startingPrice,
    minIncrement,
    startTime: new Date(now - startedAgoMs),
    endTime: new Date(now + endsInMs),
    status,
  });

  return { artwork, auction };
}
