/**
 * Words for a cancelled auction that stay true whoever stopped it. Artists can only cancel
 * before an auction opens; ArtBid (an admin) can also stop a live one.
 */
export function cancelledCopy(cancelledBy) {
  if (cancelledBy === 'admin') {
    return {
      headline: 'This auction was cancelled.',
      detail: 'ArtBid stopped this sale, so no one wins it and nothing is charged.',
      bidder: 'ArtBid cancelled this auction · nothing is charged',
      studio: 'Cancelled by ArtBid',
    };
  }
  if (cancelledBy === 'artist') {
    return {
      headline: 'This auction was cancelled before it opened.',
      detail: '',
      bidder: 'The artist cancelled this auction',
      studio: 'Cancelled before opening',
    };
  }
  return {
    headline: 'This auction was cancelled.',
    detail: '',
    bidder: 'This auction was cancelled',
    studio: 'Cancelled',
  };
}
