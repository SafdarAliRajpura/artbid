import { api, unwrap } from '@/lib/api';

/**
 * GET /api/site: the announcement banner and the homepage's curated picks. Shared by the banner
 * and the homepage, so one page view asks once (cached for a minute).
 */
const TTL_MS = 60_000;
let cache = null;

export function loadSite() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.promise;
  const promise = api
    .get('/site')
    .then(unwrap)
    .catch(() => ({
      announcement: null,
      curation: { featuredAuctionId: null, spotlightSlug: null, pinnedArtworkIds: [] },
      ai: false,
    }));
  cache = { at: Date.now(), promise };
  return promise;
}

export const clearSiteCache = () => {
  cache = null;
};

/**
 * Applies an admin's homepage picks to what the homepage loaded. `extras` holds picks that weren't
 * in the loaded lists (fetched separately). Anything missing falls back to the automatic choice.
 */
export function applyCuration({
  curation,
  live = [],
  upcoming = [],
  artworks = [],
  artists = [],
  extras = {},
  fallbackSpotlight,
}) {
  const pickedId = curation?.featuredAuctionId;
  const featured =
    (pickedId && ([...live, ...upcoming].find((a) => a.id === pickedId) ?? extras.featured)) || live[0] || upcoming[0] || null;

  const slug = curation?.spotlightSlug;
  const spotlight = (slug && (artists.find((a) => a.slug === slug) ?? extras.spotlight)) || fallbackSpotlight || null;

  const pinnedIds = curation?.pinnedArtworkIds ?? [];
  const byId = new Map([...artworks, ...(extras.pinned ?? [])].map((w) => [w.id, w]));
  const pinned = pinnedIds.map((id) => byId.get(id)).filter(Boolean);
  const pinnedSet = new Set(pinned.map((w) => w.id));
  const ordered = [...pinned, ...artworks.filter((w) => !pinnedSet.has(w.id))];

  return { featured, spotlight, artworks: ordered };
}
