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
