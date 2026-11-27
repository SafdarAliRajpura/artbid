/** Pure helpers for the auction floor page. */
import { LOCALE } from '@/lib/format';

export const CLOSING_SOON_MS = 60 * 60 * 1000;

/** Live and ending within the hour. */
export const isClosingSoon = (auction, now = Date.now()) =>
  auction.status === 'live' && new Date(auction.endTime).getTime() - now <= CLOSING_SOON_MS;

const startOfDay = (ms) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** "Today", "Tomorrow", or e.g. "Fri, 4 Dec". */
export function dayLabel(date, now = Date.now()) {
  const days = Math.round((startOfDay(new Date(date).getTime()) - startOfDay(now)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(date));
}

/** Upcoming auctions grouped by the day they open, in order. */
export function groupByOpeningDay(auctions, now = Date.now()) {
  const groups = [];
  for (const auction of auctions) {
    const label = dayLabel(auction.startTime, now);
    const last = groups.at(-1);
    if (last && last.label === label) last.items.push(auction);
    else groups.push({ label, items: [auction] });
  }
  return groups;
}

export const BID_STREAM_SIZE = 6;

/** Adds a live bid to the top of the stream (newest first, de-duplicated, capped). */
export function pushBid(stream, entry) {
  if (!entry?.id || stream.some((b) => b.id === entry.id)) return stream;
  return [entry, ...stream].slice(0, BID_STREAM_SIZE);
}
