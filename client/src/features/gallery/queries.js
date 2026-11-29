/** The gallery page's first requests (also started early by public/boot-loader.js). */
export const GALLERY_PAGE_SIZE = 12;

export const SPOTLIGHT_QUERIES = {
  live: { status: 'live', sort: 'ending_soon', limit: 1 },
  scheduled: { status: 'scheduled', sort: 'starting_soon', limit: 1 },
  works: { limit: 1 },
  artists: { limit: 1 },
};

/** One page of the collection; empty filters are left out of the URL. */
export const galleryListQuery = ({ page, sort, q, medium, status }) => ({
  page,
  limit: GALLERY_PAGE_SIZE,
  sort,
  q: q?.trim() || undefined,
  medium: medium || undefined,
  status: status || undefined,
});
