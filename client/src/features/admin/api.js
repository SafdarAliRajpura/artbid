import { api, unwrap, unwrapList } from '@/lib/api';

const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null));

/** /api/admin/* (admins only; the server checks every call). */
export const adminApi = {
  overview: (days, signal) => api.get('/admin/overview', { params: { days }, signal }).then(unwrap),
  activity: (signal) => api.get('/admin/activity', { params: { limit: 40 }, signal }).then(unwrap),
  live: (signal) => api.get('/admin/live', { signal }).then(unwrap),

  auctions: (params, signal) => api.get('/admin/auctions', { params: clean(params), signal }).then(unwrapList),
  cancelAuction: (id, reason) => api.post(`/admin/auctions/${id}/cancel`, { reason }).then(unwrap),

  users: (params, signal) => api.get('/admin/users', { params: clean(params), signal }).then(unwrapList),
  setUserActive: (id, active, reason) => api.patch(`/admin/users/${id}`, { active, reason }).then(unwrap),

  artworks: (params, signal) => api.get('/admin/artworks', { params: clean(params), signal }).then(unwrapList),
  setArtworkHidden: (id, hidden, reason) => api.patch(`/admin/artworks/${id}`, { hidden, reason }).then(unwrap),

  payments: (params, signal) => api.get('/admin/payments', { params: clean(params), signal }).then(unwrapList),
  refund: (id, { amount, reason }) => api.post(`/admin/payments/${id}/refund`, clean({ amount, reason })).then(unwrap),

  messages: (params, signal) => api.get('/admin/messages', { params: clean(params), signal }).then(unwrapList),
  setMessageHandled: (id, handled) => api.patch(`/admin/messages/${id}`, { handled }).then(unwrap),

  log: (params, signal) => api.get('/admin/log', { params: clean(params), signal }).then(unwrapList),

  // detail panels and search
  user: (id, signal) => api.get(`/admin/users/${id}`, { signal }).then(unwrap),
  auction: (id, signal) => api.get(`/admin/auctions/${id}`, { signal }).then(unwrap),
  payment: (id, signal) => api.get(`/admin/payments/${id}`, { signal }).then(unwrap),
  search: (q, signal) => api.get('/admin/search', { params: { q }, signal }).then(unwrap),

  // artists, unpaid lots
  setArtistVerified: (profileId, verified, reason) => api.patch(`/admin/artists/${profileId}`, { verified, reason }).then(unwrap),
  remind: (auctionId) => api.post(`/admin/auctions/${auctionId}/remind`).then(unwrap),
  remindOverdue: () => api.post('/admin/auctions/remind-overdue').then(unwrap),
  runnerUp: (auctionId, reason) => api.post(`/admin/auctions/${auctionId}/runner-up`, { reason }).then(unwrap),

  // homepage and announcement
  site: (signal) => api.get('/admin/site', { signal }).then(unwrap),
  saveCuration: (body) => api.put('/admin/site/curation', body).then(unwrap),
  postAnnouncement: (body) => api.put('/admin/site/announcement', body).then(unwrap),
  removeAnnouncement: () => api.delete('/admin/site/announcement').then(unwrap),

  health: (signal) => api.get('/admin/health', { signal }).then(unwrap),
  // 3D views
  constellation: (days, signal) => api.get('/admin/constellation', { params: { days }, signal }).then(unwrap),
  bidHeatmap: (days, signal) => api.get('/admin/bid-heatmap', { params: { days }, signal }).then(unwrap),
  auctionClock: (signal) => api.get('/admin/auction-clock', { signal }).then(unwrap),
  moneyFlow: (days, signal) => api.get('/admin/money-flow', { params: { days }, signal }).then(unwrap),
  /** A plain link (the browser downloads it with the session cookie). */
  exportUrl: (kind, params = {}) => {
    const query = new URLSearchParams(clean(params)).toString();
    return `${api.defaults.baseURL}/admin/export/${kind}${query ? `?${query}` : ''}`;
  },
};

/** Lets an open page know something changed in a detail panel, so it can refresh its list. */
export const ADMIN_CHANGED = 'artbid:admin-changed';
export const announceChange = (kind) => window.dispatchEvent(new CustomEvent(ADMIN_CHANGED, { detail: { kind } }));
