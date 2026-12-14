import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { ContactMessage, Notification } from '../src/models/index.js';
import { createUser, loginAgent } from './helpers.js';

const BASE = Date.parse('2026-12-01T10:00:00Z');

/** Inserts `count` notifications for `user`, oldest first; some share a timestamp to test the _id tie-break. */
async function seedNotifications(user, count, { from = 0 } = {}) {
  const docs = Array.from({ length: count }, (_, i) => {
    const n = from + i;
    const at = new Date(BASE + Math.floor(n / 2) * 60_000); // pairs share a createdAt
    return {
      _id: new mongoose.Types.ObjectId(),
      user: user._id,
      type: 'system',
      title: `Notice ${n}`,
      message: '',
      link: '',
      data: {},
      readAt: null,
      createdAt: at,
      updatedAt: at,
    };
  });
  await Notification.collection.insertMany(docs);
  return docs;
}

const titles = (res) => res.body.data.map((n) => n.title);

describe('feed paging by cursor', () => {
  it('pages notifications with no repeats or gaps while items arrive and leave', async () => {
    const { user } = await createUser({ name: 'Feed Reader' });
    const agent = await loginAgent(user);
    await seedNotifications(user, 25);

    const first = await agent.get('/api/notifications?unread=true&limit=10').expect(200);
    expect(titles(first)).toEqual(Array.from({ length: 10 }, (_, i) => `Notice ${24 - i}`));
    expect(first.body.meta.nextCursor).toMatch(/^\d+_[a-f\d]{24}$/);

    // Meanwhile: three loaded notices are read (they leave the unread filter) and two new ones arrive
    const loadedIds = first.body.data.slice(0, 3).map((n) => n.id ?? n._id);
    await Notification.updateMany({ _id: { $in: loadedIds } }, { $set: { readAt: new Date() } });
    await seedNotifications(user, 2, { from: 100 });

    const second = await agent.get(`/api/notifications?unread=true&limit=10&before=${first.body.meta.nextCursor}`).expect(200);
    // page numbers would have skipped Notice 14..12 and repeated nothing useful; the cursor continues exactly
    expect(titles(second)).toEqual(Array.from({ length: 10 }, (_, i) => `Notice ${14 - i}`));

    const last = await agent.get(`/api/notifications?unread=true&limit=10&before=${second.body.meta.nextCursor}`).expect(200);
    expect(titles(last)).toEqual(['Notice 4', 'Notice 3', 'Notice 2', 'Notice 1', 'Notice 0']);
    expect(last.body.meta.nextCursor).toBeNull();
  });

  it('says there is no next page when the last page is exactly full', async () => {
    const { user } = await createUser({ name: 'Exact Pages' });
    const agent = await loginAgent(user);
    await seedNotifications(user, 10);
    const res = await agent.get('/api/notifications?limit=10').expect(200);
    expect(res.body.data).toHaveLength(10);
    expect(res.body.meta.nextCursor).toBeNull();
  });

  it('rejects a malformed cursor with a clear message', async () => {
    const { user } = await createUser({ name: 'Bad Cursor' });
    const agent = await loginAgent(user);
    const res = await agent.get('/api/notifications?before=yesterday').expect(400);
    expect(res.body.error.details[0]).toMatchObject({ field: 'before', message: 'Invalid cursor' });
  });

  it('keeps the admin inbox continuous after messages are marked handled', async () => {
    const { user: admin } = await createUser({ role: 'admin', name: 'Inbox Admin' });
    const agent = await loginAgent(admin);
    const docs = Array.from({ length: 6 }, (_, i) => ({
      _id: new mongoose.Types.ObjectId(),
      name: `Sender ${i}`,
      email: `sender${i}@example.com`,
      topic: 'general',
      message: 'Hello there, a question about bidding.',
      status: 'emailed',
      handledAt: null,
      createdAt: new Date(BASE + i * 60_000),
      updatedAt: new Date(BASE + i * 60_000),
    }));
    await ContactMessage.collection.insertMany(docs);

    const first = await agent.get('/api/admin/messages?state=open&limit=3').expect(200);
    expect(first.body.data.map((m) => m.name)).toEqual(['Sender 5', 'Sender 4', 'Sender 3']);
    expect(first.body.meta.open).toBe(6);

    for (const m of first.body.data.slice(0, 2)) {
      await agent.patch(`/api/admin/messages/${m.id}`).send({ handled: true }).expect(200);
    }
    const next = await agent.get(`/api/admin/messages?state=open&limit=3&before=${first.body.meta.nextCursor}`).expect(200);
    expect(next.body.data.map((m) => m.name)).toEqual(['Sender 2', 'Sender 1', 'Sender 0']);
    expect(next.body.meta).toMatchObject({ open: 4, nextCursor: null });
  });

  it('serves the action log and payments by cursor too', async () => {
    const { user: admin } = await createUser({ role: 'admin', name: 'Log Admin' });
    const agent = await loginAgent(admin);
    const log = await agent.get('/api/admin/log?limit=5').expect(200);
    expect(log.body.meta).toHaveProperty('nextCursor');
    const payments = await agent.get('/api/admin/payments?limit=5').expect(200);
    expect(payments.body.meta).toHaveProperty('nextCursor');
    expect(payments.body.meta).toHaveProperty('totals');
  });
});
