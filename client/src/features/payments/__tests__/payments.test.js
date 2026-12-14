import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { dueText, methodLabel, paymentLabel, winnerNextStep } from '../paymentView';

vi.mock('../api', () => ({
  paymentsApi: {
    createOrder: vi.fn(async () => ({
      keyId: 'rzp_test_x',
      orderId: 'order_Abc123',
      amount: 500_000,
      currency: 'INR',
      description: 'Glasshouse Dreams',
      prefill: { name: 'Rohan', email: 'rohan@artbid.test' },
    })),
    verify: vi.fn(async () => ({ status: 'paid' })),
  },
}));

afterEach(() => {
  delete window.Razorpay;
  document.head.querySelectorAll('script[src*="razorpay"]').forEach((s) => s.remove());
  vi.clearAllMocks();
});

describe('payment labels', () => {
  it('describes each state, falling back to awaiting', () => {
    expect(paymentLabel('paid')).toEqual({ label: 'Paid', tone: 'success' });
    expect(paymentLabel('nonsense').label).toBe('Awaiting payment');
    expect(methodLabel('upi')).toBe('UPI');
    expect(methodLabel('cardless_emi')).toBe('Cardless_emi');
  });

  it('says how long is left to pay', () => {
    const now = Date.UTC(2026, 10, 30, 10);
    const inHours = (h) => new Date(now + h * 3_600_000).toISOString();
    expect(dueText(inHours(30), now)).toBe('Pay within 1 day 6 h');
    expect(dueText(inHours(48), now)).toBe('Pay within 2 days');
    expect(dueText(inHours(5.5), now)).toBe('Pay within 5 h');
    expect(dueText(inHours(0.25), now)).toBe('Pay within 15 min');
    expect(dueText(inHours(-1), now)).toMatch(/overdue/);
    expect(dueText(null, now)).toBe('');
  });
});

describe('Razorpay checkout loader', () => {
  it('adds the script once and resolves to window.Razorpay', async () => {
    const { loadCheckout } = await import('../loadCheckout');
    const first = loadCheckout();
    const second = loadCheckout();
    const scripts = document.head.querySelectorAll('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    expect(scripts).toHaveLength(1);
    window.Razorpay = function Razorpay() {};
    scripts[0].onload();
    await expect(first).resolves.toBe(window.Razorpay);
    await expect(second).resolves.toBe(window.Razorpay);
  });
});

describe('paying for a lot', () => {
  it('creates the order on the server, opens Checkout, and verifies the result', async () => {
    let options;
    const open = vi.fn();
    window.Razorpay = vi.fn(function Razorpay(opts) {
      options = opts;
      this.open = open;
      this.on = vi.fn();
    });
    const { paymentsApi } = await import('../api');
    const { usePayForLot } = await import('../usePayForLot');
    const onPaid = vi.fn();
    const { result } = renderHook(() => usePayForLot('a1', { onPaid }));

    await act(() => result.current.pay());
    expect(paymentsApi.createOrder).toHaveBeenCalledWith('a1');
    expect(open).toHaveBeenCalled();
    expect(options).toMatchObject({ key: 'rzp_test_x', order_id: 'order_Abc123', amount: 500_000, currency: 'INR' });
    expect(result.current.phase).toBe('checkout');

    const checkoutResult = {
      razorpay_order_id: 'order_Abc123',
      razorpay_payment_id: 'pay_X1',
      razorpay_signature: 'f'.repeat(64),
    };
    await act(() => options.handler(checkoutResult));
    expect(paymentsApi.verify).toHaveBeenCalledWith(checkoutResult);
    expect(result.current.phase).toBe('paid');
    expect(onPaid).toHaveBeenCalledWith({ status: 'paid' });
  });

  it('shows the error and stays payable when the order cannot be created', async () => {
    const { paymentsApi } = await import('../api');
    paymentsApi.createOrder.mockRejectedValueOnce(new Error('This lot is already paid for'));
    window.Razorpay = vi.fn();
    const { usePayForLot } = await import('../usePayForLot');
    const { result } = renderHook(() => usePayForLot('a1'));

    await act(() => result.current.pay());
    expect(result.current).toMatchObject({ phase: 'idle', error: 'This lot is already paid for', busy: false });
    expect(window.Razorpay).not.toHaveBeenCalled();
  });
});

describe('winnerNextStep', () => {
  const now = Date.parse('2026-12-14T10:00:00Z');
  const buyer = { viewer: 'buyer', status: 'awaiting', canPay: true, dueAt: '2026-12-15T16:00:00Z' };

  it('asks for payment with the real deadline from the server', () => {
    expect(winnerNextStep(buyer, now)).toEqual({
      action: 'pay',
      label: 'Pay now',
      note: 'Pay within 1 day 6 h to make it yours.',
    });
  });

  it('says so when the deadline has passed but the lot can still be paid', () => {
    expect(winnerNextStep({ ...buyer, dueAt: '2026-12-14T09:00:00Z' }, now).note).toBe(
      'Your payment is overdue: please pay as soon as you can.'
    );
    expect(winnerNextStep({ ...buyer, dueAt: null }, now).note).toBe('Complete your payment to make it yours.');
  });

  it('offers the receipt, not "Pay now", once the lot is paid or refunded', () => {
    expect(winnerNextStep({ ...buyer, status: 'paid', canPay: false }, now)).toMatchObject({
      action: 'receipt',
      label: 'View receipt',
    });
    expect(winnerNextStep({ ...buyer, status: 'refunded', canPay: false }, now)).toMatchObject({
      action: 'receipt',
      note: 'This payment was refunded.',
    });
  });

  it('offers nothing to the artist or while the summary is unknown', () => {
    expect(winnerNextStep({ ...buyer, viewer: 'seller' }, now)).toBeNull();
    expect(winnerNextStep(null, now)).toBeNull();
  });
});
