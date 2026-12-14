/**
 * One look per artwork status, used everywhere a status is shown. The gallery convention:
 * a red dot means the work has sold; gold means it is on the block. Always show the word too.
 */
export const ARTWORK_STATUS_STYLE = Object.freeze({
  available: { tone: 'neutral', dot: 'bg-fg-subtle' },
  in_auction: { tone: 'accent', dot: 'bg-accent' },
  sold: { tone: 'danger', dot: 'bg-danger' },
});

export const artworkStatusStyle = (status) => ARTWORK_STATUS_STYLE[status] ?? ARTWORK_STATUS_STYLE.available;

/**
 * The status of an in-auction work's auction ('scheduled' or 'live'), whichever way the API sent it:
 * artwork lists carry `auctionStatus`, a single artwork carries its `latestAuction`.
 */
export const auctionStatusOf = (artwork) => artwork?.auctionStatus ?? artwork?.latestAuction?.status;

/** True while a work waits for its auction to open (in auction, but not live yet). */
export const isUpcomingLot = (artwork) => artwork?.status === 'in_auction' && auctionStatusOf(artwork) === 'scheduled';

/**
 * Whether the artist may delete a work: only an available one that was never auctioned
 * (the server keeps anything with a sale or auction record). Lists flag `hasAuctionHistory`;
 * a single artwork carries its `latestAuction`.
 */
export const canDeleteArtwork = (artwork) =>
  artwork?.status === 'available' && !artwork.hasAuctionHistory && !artwork.latestAuction;
