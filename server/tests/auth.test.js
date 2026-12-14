import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { ArtistProfile } from '../src/models/index.js';
import { app, createUser, loginAgent, PASSWORD } from './helpers.js';

describe('authentication', () => {
  it('registers a collector and sets an httpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Rohan Shah', email: 'rohan@test.dev', password: 'Gallery2026', role: 'bidder' });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ name: 'Rohan Shah', role: 'bidder' });
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toMatch(/artbid_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it('creates an artist profile when an artist registers', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Meera Kapadia', email: 'meera@test.dev', password: 'Gallery2026', role: 'artist' });

    expect(res.status).toBe(201);
    expect(res.body.data.artistProfile.slug).toMatch(/^meera-kapadia-/);
    expect(await ArtistProfile.exists({ user: res.body.data.user.id })).toBeTruthy();
  });

  it('rejects duplicate emails with a field-level error', async () => {
    const { user } = await createUser();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Copy Cat', email: user.email, password: 'Gallery2026' });

    expect(res.status).toBe(409);
    expect(res.body.error.details[0].field).toBe('email');
  });

  it('validates registration input', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: 'short' });

    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('logs in, reads the session and logs out', async () => {
    const { user } = await createUser();
    const agent = request.agent(app);

    expect((await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD })).status).toBe(200);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(user.email);

    await agent.post('/api/auth/logout');
    // signed out: no session cookie, so the visitor is a guest (no error in their console)
    const after = await agent.get('/api/auth/me');
    expect(after.status).toBe(200);
    expect(after.body.data).toBeNull();
  });

  it('still rejects a session that is sent but no longer valid', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  it('uses the same generic error for a wrong password and an unknown email', async () => {
    const { user } = await createUser();
    const wrongPassword = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong-pass1' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'ghost@test.dev', password: 'wrong-pass1' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('enforces roles on the server', async () => {
    const { user } = await createUser({ role: 'bidder' });
    const agent = await loginAgent(user);

    expect((await agent.get('/api/dev/artist-only')).status).toBe(403);
    expect((await agent.get('/api/dev/bidder-only')).status).toBe(200);
  });

  it('never accepts a socket token as an API session', async () => {
    const { user } = await createUser();
    const agent = await loginAgent(user);
    const { body } = await agent.get('/api/auth/socket-token');

    expect(body.data.token).toBeTruthy();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.data.token}`);
    expect(res.status).toBe(401);
  });
});
