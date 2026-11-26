import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, createUser, PASSWORD } from './helpers.js';

describe('auth rate limits', () => {
  it('locks password guessing per account, even when the attacker rotates IPs', async () => {
    const { user } = await createUser();
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', `203.0.113.${i + 1}`) // a different "client IP" every time
        .send({ email: user.email.toUpperCase(), password: `wrong-${i}` });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);

    // Other accounts are unaffected.
    const { user: other } = await createUser();
    const ok = await request(app).post('/api/auth/login').send({ email: other.email, password: PASSWORD });
    expect(ok.status).toBe(200);
  });

  it('caps new accounts per client, counting successful sign-ups too', async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: `New Collector ${i}`, email: `new${i}@limits.test`, password: 'Password@123', role: 'bidder' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 201)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
