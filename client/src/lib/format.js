const CURRENCY = import.meta.env.VITE_CURRENCY || 'INR';
export const LOCALE = import.meta.env.VITE_LOCALE || 'en-IN';

const priceFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const relativeFormatter = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

const UNITS = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
  ['second', 1],
];

export const formatPrice = (value) => priceFormatter.format(Number(value) || 0);

const paiseFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Money that can include paise (payments and refunds): "₹666.67", but still "₹22,500" for whole
 * rupees. formatPrice rounds to the rupee, which is right for bids but not for refund limits.
 */
export function formatAmount(value) {
  const amount = Math.round((Number(value) || 0) * 100) / 100;
  return Number.isInteger(amount) ? priceFormatter.format(amount) : paiseFormatter.format(amount);
}

export const formatDateTime = (date) => dateTimeFormatter.format(new Date(date));

const dateFormatter = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' });
/** "19 Dec 2026" */
export const formatDate = (date) => dateFormatter.format(new Date(date));

export function formatRelative(date) {
  const diffSeconds = (new Date(date).getTime() - Date.now()) / 1000;
  for (const [unit, seconds] of UNITS) {
    if (Math.abs(diffSeconds) >= seconds || unit === 'second') {
      return relativeFormatter.format(Math.round(diffSeconds / seconds), unit);
    }
  }
  return '';
}

/** 93_600_000 → "1 day 2 h" */
export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const totalMinutes = Math.round(ms / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  return (
    [days && `${days} ${days === 1 ? 'day' : 'days'}`, hours && `${hours} h`, !days && minutes && `${minutes} min`]
      .filter(Boolean)
      .join(' ') || '0 min'
  );
}

/** Date → "YYYY-MM-DDTHH:mm" in local time, for <input type="datetime-local"> */
export function toDateTimeLocal(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
