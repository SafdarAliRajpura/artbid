/** "Rohan Shah" → "Rohan S." */
export function maskName(name = '') {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  if (!first) return 'Collector';
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

/**
 * The API only ever sends bidders as per-auction pseudonyms ("Bidder 7F3A"), plus the
 * viewer's own pseudonym, so "You" is decided by comparing those, never real user ids.
 */
export function displayBidder(bidder, myBidderId) {
  if (!bidder) return 'Collector';
  if (myBidderId && bidder.id === myBidderId) return 'You';
  return bidder.name || 'Collector';
}
