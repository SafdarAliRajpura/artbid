import { paths } from '@/routes/paths';

export const ROLES = Object.freeze({ ARTIST: 'artist', BIDDER: 'bidder', ADMIN: 'admin' });

export const roleLabel = (role) => (role === ROLES.ARTIST ? 'Artist' : role === ROLES.ADMIN ? 'Admin' : 'Collector');

/** Where a user lands after signing in: their own dashboard. */
export const homeFor = (user) =>
  user?.role === ROLES.ARTIST ? paths.studio : user?.role === ROLES.ADMIN ? paths.admin : paths.me;
