import { paths } from '@/routes/paths';

export const ROLES = Object.freeze({ ARTIST: 'artist', BIDDER: 'bidder' });

export const roleLabel = (role) => (role === ROLES.ARTIST ? 'Artist' : 'Collector');

/** Where a user lands after signing in. */
export const homeFor = (user) => (user?.role === ROLES.ARTIST ? paths.studio : paths.auctions);
