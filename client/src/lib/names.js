/** "Rohan Shah" → "Rohan S." */
export function maskName(name = '') {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  if (!first) return 'Collector';
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

/**
 * The API sends each bidder's display name with a per-auction bidder id (never a real user id),
 * plus the viewer's own bidder id, so "You" is decided by comparing those ids.
 */
export function displayBidder(bidder, myBidderId) {
  if (!bidder) return 'Collector';
  if (myBidderId && bidder.id === myBidderId) return 'You';
  return bidder.name || 'Collector';
}
