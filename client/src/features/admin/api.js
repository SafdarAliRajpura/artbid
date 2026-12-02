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
};
