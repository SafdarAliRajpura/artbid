/** The auction floor's first requests (also started early by public/boot-loader.js). */
export const AUCTIONS_PAGE_SIZE = 12;

/** Each tab's sort order (the page's tabs use these). */
export const TAB_SORTS = { live: 'ending_soon', scheduled: 'starting_soon', ended: 'recently_ended' };

/** Tab badge count: one item is enough to read meta.total. */
export const auctionCountQuery = (tab) => ({ status: tab.id, limit: 1, sort: tab.sort });

export const auctionListQuery = (tab, page) => ({ status: tab.id, sort: tab.sort, page, limit: AUCTIONS_PAGE_SIZE });
