import { api, unwrap, unwrapList } from '@/lib/api';

export const artistsApi = {
  list: (params, signal) => api.get('/artists', { params, signal }).then(unwrapList),
  get: (slug, signal) => api.get(`/artists/${slug}`, { signal }).then(unwrap),
  artworks: (slug, params, signal) => api.get(`/artists/${slug}/artworks`, { params, signal }).then(unwrapList),
  me: (signal) => api.get('/artists/me', { signal }).then(unwrap),
  dashboard: (signal) => api.get('/artists/me/dashboard', { signal }).then(unwrap),
  earnings: (params, signal) => api.get('/artists/me/earnings', { params, signal }).then(unwrapList),
  insights: (signal) => api.get('/artists/me/insights', { signal }).then(unwrap),
  updateMe: (body) => api.patch('/artists/me', body).then(unwrap),
  uploadImage: (kind, file) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.put(`/artists/me/${kind}`, formData, { timeout: 60_000 }).then(unwrap);
  },
};
