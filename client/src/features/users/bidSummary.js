/**
 * "My bids" summary helpers (pure, so they're testable). The summary comes from
 * GET /users/me/bids/summary: { joined, won, open: [{ id, viewerBidderId, state, currentPrice }] }.
 */

/** myBidderId is this collector's per-auction bidder id (live updates never carry real user ids). */
export function stateFromSummary(summary, myBidderId) {
  if (summary.status === 'ended') return summary.highestBidderId === myBidderId ? 'won' : 'lost';
  if (summary.status === 'cancelled') return 'cancelled';
  return summary.highestBidderId === myBidderId ? 'leading' : 'outbid';
}

/** Applies one lobby:update. Returns the same object when the auction isn't one of ours. */
export function applyLobbyUpdate(data, update) {
  const row = data?.open.find((r) => r.id === update.auctionId);
  if (!row) return data;
  const state = stateFromSummary(update, row.viewerBidderId);
  const others = data.open.filter((r) => r !== row);
  if (state === 'won') return { ...data, won: data.won + 1, open: others };
  if (state === 'lost' || state === 'cancelled') return { ...data, open: others };
  return { ...data, open: data.open.map((r) => (r === row ? { ...r, state, currentPrice: update.currentPrice } : r)) };
}

/** The four numbers the page shows. While you lead, your top bid is the current price. */
export function summaryNumbers(data) {
  const leading = data.open.filter((r) => r.state === 'leading');
  return {
    leading: leading.length,
    outbid: data.open.filter((r) => r.state === 'outbid').length,
    won: data.won,
    committed: leading.reduce((sum, r) => sum + (r.currentPrice ?? 0), 0),
  };
}
