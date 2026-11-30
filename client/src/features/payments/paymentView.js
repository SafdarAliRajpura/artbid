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
