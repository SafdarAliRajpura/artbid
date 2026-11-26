import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, createAuctionDoc, createUser, loginAgent } from './helpers.js';
import { Artwork } from '../src/models/index.js';
import { isLocalMongoUri } from '../src/utils/mongoUri.js';

describe('input and business-rule hardening', () => {
  it('rejects javascript: and data: links on profiles', async () => {
    const { user } = await createUser({ role: 'artist' });
    const agent = await loginAgent(user);

    for (const website of ['javascript:alert(1)', 'data:text/html,<script>x</script>']) {
      const res = await agent.patch('/api/artists/me').send({ socialLinks: { website } });
      expect(res.status).toBe(400);
    }
    const ok = await agent.patch('/api/artists/me').send({ socialLinks: { website: 'https://meera.art' } });
    expect(ok.status).toBe(200);
  });

  it('rejects javascript: avatar URLs', async () => {
    const { user } = await createUser();
    const agent = await loginAgent(user);
    const res = await agent.patch('/api/users/me').send({ avatarUrl: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
  });

  it('freezes a lot once bidding has started (no bait-and-switch)', async () => {
    const { user: artist, profile } = await createUser({ role: 'artist' });
    const { auction, artwork } = await createAuctionDoc({ artist, profile });
    const artistAgent = await loginAgent(artist);

    // Before any bid the artist may still fix a typo.
    await artistAgent.patch(`/api/artworks/${artwork._id}`).send({ title: 'Typo fixed' }).expect(200);

    const { user: collector } = await createUser();
    const collectorAgent = await loginAgent(collector);
    await collectorAgent.post(`/api/auctions/${auction._id}/bids`).send({ amount: 1000 }).expect(201);

    const res = await artistAgent.patch(`/api/artworks/${artwork._id}`).send({ title: 'Something else entirely' });
    expect(res.status).toBe(409);
    expect((await Artwork.findById(artwork._id)).title).toBe('Typo fixed');
  });

  it('answers disallowed CORS origins with 403, not 500', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('seed guard', () => {
  it('only treats this machine as a local database', () => {
    expect(isLocalMongoUri('mongodb://127.0.0.1:27017/artbid')).toBe(true);
    expect(isLocalMongoUri('mongodb://localhost/artbid')).toBe(true);
    expect(isLocalMongoUri('mongodb+srv://user:pw@cluster0.abc.mongodb.net/artbid')).toBe(false);
    expect(isLocalMongoUri('mongodb://db.example.com:27017,localhost/artbid')).toBe(false);
    expect(isLocalMongoUri('')).toBe(false);
  });
});
