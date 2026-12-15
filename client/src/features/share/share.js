/** Links and wording for sharing an artwork or auction (the card itself is drawn by api/card.js). */

/** The designed card image: "story" (1080×1920) for the share sheet, "og" (1200×630) for previews. */
export const cardUrl = (type, id, format = 'story') => `/api/card?type=${type}&id=${id}&format=${format}`;

/** The public page being shared. */
export const pageUrl = (type, id) => `${window.location.origin}/${type}/${id}`;

export const whatsappUrl = (text, url) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;

/** "artbid-mohini-on-a-swing.png" */
export function cardFileName(title = 'artwork') {
  const slug = String(title)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `artbid-${slug || 'artwork'}.png`;
}

const quoted = (title, artist) => (artist ? `“${title}” by ${artist}` : `“${title}”`);

/** The message that goes with a shared artwork. */
export const artworkShareText = (artwork) => `${quoted(artwork.title, artwork.profile?.displayName)} on ArtBid`;

/** The message that goes with a shared auction; the winner's says so. */
export function auctionShareText(auction, { isWinner = false } = {}) {
  const lot = quoted(auction.artwork?.title ?? 'Artwork', auction.profile?.displayName);
  if (isWinner) return `I just won ${lot} at auction on ArtBid!`;
  if (auction.status === 'live') return `Bidding is live on ${lot} at ArtBid`;
  if (auction.status === 'scheduled') return `${lot} goes under the hammer soon at ArtBid`;
  if (auction.status === 'ended' && auction.winner) return `${lot} sold at auction on ArtBid`;
  return `${lot} on ArtBid`;
}

/**
 * Copies text, falling back to a hidden field where the clipboard API is blocked. The field goes
 * inside `container` (the open dialog): everything outside a modal dialog is inert, so it
 * couldn't be selected there. Resolves to whether the text was copied.
 */
export async function copyText(text, container = document.body) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // fall through to the older route
  }
  const previous = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  container.appendChild(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previous?.focus?.(); // selecting the field took focus from the button
  }
}
