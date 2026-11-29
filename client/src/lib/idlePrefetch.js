/**
 * Warm the code for the pages people open most, once the current page has fully loaded and the
 * browser is idle, so the next click shows its page without waiting for a download. Skipped on
 * data-saver or very slow connections. The imports match the router's, so these are the very
 * chunks a navigation would fetch (and the browser caches them).
 */
const COMMON_PAGES = [
  () => import('@/pages/gallery/GalleryPage'),
  () => import('@/pages/auctions/AuctionsPage'),
  () => import('@/pages/auctions/AuctionRoomPage'),
  () => import('@/pages/artworks/ArtworkDetailPage'),
  () => import('@/pages/artists/ArtistProfilePage'),
];

export function shouldPrefetch(connection = typeof navigator !== 'undefined' ? navigator.connection : undefined) {
  if (!connection) return true;
  if (connection.saveData) return false;
  return !['slow-2g', '2g'].includes(connection.effectiveType);
}

let started = false;

export function prefetchCommonPages() {
  if (started || typeof window === 'undefined' || !shouldPrefetch()) return;
  started = true;
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500));
  const run = () =>
    idle(() => {
      // one at a time, so this never competes with what the visitor is doing
      COMMON_PAGES.reduce((chain, load) => chain.then(() => load().catch(() => {})), Promise.resolve());
    });
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run, { once: true });
}
