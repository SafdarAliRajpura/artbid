import { describe, expect, it } from 'vitest';
import { groupPaymentsByPeriod, paymentPlaques } from '../adminMath';

const now = new Date(2026, 11, 12, 15, 0);
const at = (day, hour = 10) => new Date(2026, 11, day, hour).toISOString();

describe('payment receipts by period', () => {
  it('groups under Today, Yesterday, Last 7 days and then by month, with each group’s takings', () => {
    const groups = groupPaymentsByPeriod(
      [
        { id: 'a', status: 'paid', amount: 22500, paidAt: at(12, 9) },
        { id: 'b', status: 'partially_refunded', amount: 27000, amountRefunded: 5000, paidAt: at(12, 8) },
        { id: 'c', status: 'failed', amount: 9000, paidAt: null, createdAt: at(11) },
        { id: 'd', status: 'refunded', amount: 5000, duplicate: true, paidAt: at(11) },
        { id: 'e', status: 'paid', amount: 18500, paidAt: at(6) },
        { id: 'f', status: 'paid', amount: 4000, paidAt: at(2) },
        { id: 'g', status: 'paid', amount: 9500, paidAt: new Date(2026, 10, 29).toISOString() },
      ],
      now
    );
    expect(groups.map((g) => g.label)).toEqual(['Today', 'Yesterday', 'Last 7 days', 'December', 'November']);
    expect(groups[0]).toMatchObject({ total: 49500, sales: 2, refunded: 5000 });
    // a failed checkout and an auto-refunded duplicate bring nothing in
    expect(groups[1]).toMatchObject({ total: 0, sales: 0 });
    expect(groups[1].items.map((p) => p.id)).toEqual(['c', 'd']);
    expect(groups[2].items.map((p) => p.id)).toEqual(['e']);
    expect(groups[3].items.map((p) => p.id)).toEqual(['f']);
  });

  it('adds the year for an earlier year', () => {
    const [group] = groupPaymentsByPeriod(
      [{ id: 'x', status: 'paid', amount: 1, paidAt: new Date(2025, 0, 5).toISOString() }],
      now
    );
    expect(group.label).toBe('January 2025');
  });
});

describe('payment plaques', () => {
  const rupees = (n) => `₹${n}`;

  it('explains each total', () => {
    const plaques = Object.fromEntries(
      paymentPlaques({ paid: 572000, refunded: 17000, count: 29, failed: 0 }, rupees).map((p) => [p.key, p])
    );
    expect(plaques.paid.context).toBe('29 sales · ₹19724 on average');
    expect(plaques.refunded.context).toBe('3% of takings returned');
    expect(plaques.kept.value).toBe(555000);
    expect(plaques.failed).toMatchObject({ context: 'Every checkout went through', attention: false });
  });

  it('handles an empty house and failed checkouts', () => {
    const plaques = Object.fromEntries(
      paymentPlaques({ paid: 0, refunded: 0, count: 0, failed: 1 }, rupees).map((p) => [p.key, p])
    );
    expect(plaques.paid.context).toBe('No sales yet');
    expect(plaques.refunded.context).toBe('Nothing refunded');
    expect(plaques.failed).toMatchObject({ context: "1 checkout didn't go through", attention: true });
  });
});
