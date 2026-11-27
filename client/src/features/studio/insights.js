/** Studio dashboard numbers derived from an artist's auctions (pure, so it's testable). */

export const SALES_CHART_SIZE = 8;

/**
 * - raised: total of final prices for auctions that sold (ended with bids)
 * - bidsReceived: every bid across the artist's auctions
 * - sales: the most recent sales, oldest → newest, for the chart
 */
export function studioInsights(auctions = []) {
  const sold = auctions.filter((a) => a.status === 'ended' && a.bidCount > 0);
  const sales = [...sold]
    .sort((a, b) => new Date(a.endedAt ?? a.endTime) - new Date(b.endedAt ?? b.endTime))
    .slice(-SALES_CHART_SIZE)
    .map((a) => ({
      id: a.id,
      title: a.artwork?.title ?? 'Artwork',
      price: a.currentPrice,
      date: a.endedAt ?? a.endTime,
    }));
  return {
    raised: sold.reduce((sum, a) => sum + (a.currentPrice ?? 0), 0),
    bidsReceived: auctions.reduce((sum, a) => sum + (a.bidCount ?? 0), 0),
    soldCount: sold.length,
    live: auctions.filter((a) => a.status === 'live'),
    sales,
  };
}

/** "Good morning" / "Good afternoon" / "Good evening" for the visitor's local time. */
export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** A "nice" axis maximum just above the largest value (1, 2, 2.5, 5 × 10^n). */
export function niceMax(value) {
  if (!(value > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= value);
  return step * magnitude;
}
