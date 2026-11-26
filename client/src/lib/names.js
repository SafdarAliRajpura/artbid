/** "Rohan Shah" → "Rohan S." (privacy for other bidders) */
export function maskName(name = '') {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  if (!first) return 'Collector';
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

export function displayBidder(bidder, currentUserId) {
  if (!bidder) return 'Collector';
  if (currentUserId && bidder.id === currentUserId) return 'You';
  return maskName(bidder.name);
}
