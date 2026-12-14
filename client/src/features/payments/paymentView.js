/** Plain helpers for showing a payment's state. */

export const PAYMENT_LABELS = {
  awaiting: { label: 'Awaiting payment', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  refunded: { label: 'Refunded', tone: 'info' },
};

export const paymentLabel = (status) => PAYMENT_LABELS[status] ?? PAYMENT_LABELS.awaiting;

export const METHOD_LABELS = {
  card: 'Card',
  upi: 'UPI',
  netbanking: 'Netbanking',
  wallet: 'Wallet',
  emi: 'EMI',
  paylater: 'Pay later',
};

export const methodLabel = (method) => METHOD_LABELS[method] ?? (method ? method[0].toUpperCase() + method.slice(1) : '');

/** "Pay within 1 day 6 h", "Pay within 3 h", "Pay within 20 min", or overdue. */
export function dueText(dueAt, now = Date.now()) {
  if (!dueAt) return '';
  const ms = new Date(dueAt).getTime() - now;
  if (ms <= 0) return 'Payment is overdue: please pay as soon as you can';
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const rest = hours % 24;
    return `Pay within ${days} ${days === 1 ? 'day' : 'days'}${rest ? ` ${rest} h` : ''}`;
  }
  if (hours >= 1) return `Pay within ${hours} h`;
  return `Pay within ${Math.max(1, Math.ceil(ms / 60_000))} min`;
}

/**
 * What a winner is offered for a won lot, from the payment summary: pay (with the real
 * deadline from the server), see the receipt, or nothing (the lot is no longer theirs to pay).
 */
export function winnerNextStep(summary, now = Date.now()) {
  if (!summary || summary.viewer !== 'buyer') return null;
  if (summary.canPay) {
    let note = 'Complete your payment to make it yours.';
    if (summary.dueAt) {
      note =
        new Date(summary.dueAt).getTime() <= now
          ? 'Your payment is overdue: please pay as soon as you can.'
          : `${dueText(summary.dueAt, now)} to make it yours.`;
    }
    return { action: 'pay', label: 'Pay now', note };
  }
  if (summary.status === 'paid') return { action: 'receipt', label: 'View receipt', note: 'Paid. Thank you!' };
  if (summary.status === 'refunded') return { action: 'receipt', label: 'View receipt', note: 'This payment was refunded.' };
  return null;
}
