import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, createUser, PASSWORD } from './helpers.js';
import { RevokedToken } from '../src/models/index.js';

async function signIn(user) {
  const res = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  expect(res.status).toBe(200);
  return res.headers['set-cookie'].find((c) => c.startsWith('artbid_token=')).split(';')[0];
}

describe('session revocation', () => {
  it('stops a copied cookie from working after sign-out', async () => {
    const { user } = await createUser();
    const cookie = await signIn(user);

    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(200);

    const out = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(200);

    // Replaying the old cookie (e.g. one stolen before sign-out) is now rejected.
    const replay = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(replay.status).toBe(401);
    expect(replay.body.error.message).toMatch(/signed out/i);
  });

  it('signs out only the current device', async () => {
    const { user } = await createUser();
    const laptop = await signIn(user);
    const phone = await signIn(user);

    await request(app).post('/api/auth/logout').set('Cookie', laptop);

    expect((await request(app).get('/api/auth/me').set('Cookie', laptop)).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Cookie', phone)).status).toBe(200);
  });

  it('expires deny-list entries with the token', async () => {
    const { user } = await createUser();
    const cookie = await signIn(user);
    await request(app).post('/api/auth/logout').set('Cookie', cookie);

    const entry = await RevokedToken.findOne().lean();
    expect(entry.expiresAt.getTime()).toBeGreaterThan(Date.now());
    const ttl = (await RevokedToken.collection.indexes()).find((i) => i.key.expiresAt === 1);
    expect(ttl.expireAfterSeconds).toBe(0);
  });

  it('treats signing out without a session as a no-op', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(await RevokedToken.countDocuments()).toBe(0);
  });

  it('does not mint socket tokens for a signed-out session', async () => {
    const { user } = await createUser();
    const cookie = await signIn(user);
    const before = await request(app).get('/api/auth/socket-token').set('Cookie', cookie);
    expect(before.body.data.token).toEqual(expect.any(String));

    await request(app).post('/api/auth/logout').set('Cookie', cookie);
    const after = await request(app).get('/api/auth/socket-token').set('Cookie', cookie);
    expect(after.body.data.token).toBeNull();
  });
});
