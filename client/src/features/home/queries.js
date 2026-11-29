/**
 * The homepage's first requests. public/boot-loader.js starts these same requests before the app
 * code arrives (see lib/prefetch.js); a test keeps the two in step.
 */
export const SHOWCASE_SIZE = 3;

export const HOME_QUERIES = {
  live: { status: 'live', sort: 'ending_soon', limit: SHOWCASE_SIZE + 1 },
  scheduled: { status: 'scheduled', sort: 'starting_soon', limit: SHOWCASE_SIZE + 1 },
  ended: { status: 'ended', sort: 'recently_ended', limit: SHOWCASE_SIZE },
  artworks: { sort: 'newest', limit: 24 },
  artists: { limit: 12 },
};
