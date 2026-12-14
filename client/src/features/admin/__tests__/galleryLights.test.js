import { describe, expect, it } from 'vitest';
import { describeSystem } from '../GalleryLights';

const healthy = {
  api: { loadMs: 2 },
  database: { ok: true, pingMs: 4 },
  sockets: { connections: 3, admins: 1 },
  scheduler: { running: true, healthy: true, lastTickAt: new Date().toISOString() },
  email: { configured: true, failuresLastWeek: 0, recentFailures: [] },
  payments: { configured: true, mode: 'test', webhookConfigured: true },
};

const states = (h) => Object.fromEntries(describeSystem(h).map((p) => [p.key, p.state]));

describe('gallery lights', () => {
  it('lights every plaque when all is well', () => {
    expect(states(healthy)).toEqual({ database: 'ok', sockets: 'ok', scheduler: 'ok', email: 'ok', payments: 'ok' });
  });

  it('says what is wrong in plain words', () => {
    const parts = describeSystem({
      ...healthy,
      database: { ok: false },
      scheduler: { running: true, healthy: false },
      email: { configured: true, failuresLastWeek: 2, recentFailures: [{ id: 'a' }, { id: 'b' }] },
      payments: { configured: false },
    });
    const by = Object.fromEntries(parts.map((p) => [p.key, p]));
    expect(by.database).toMatchObject({ state: 'down', line: "The site can't read or save anything" });
    expect(by.scheduler.state).toBe('warn');
    expect(by.email).toMatchObject({ state: 'warn', line: '2 emails failed to send this week' });
    expect(by.payments.state).toBe('off');
  });

  it('stays amber while older failures from this month are still listed', () => {
    const parts = describeSystem({ ...healthy, email: { configured: true, failuresLastWeek: 0, recentFailures: [{ id: 'old' }] } });
    const email = parts.find((p) => p.key === 'email');
    expect(email).toMatchObject({ state: 'warn', line: 'Some emails failed to send earlier this month' });
  });
});
