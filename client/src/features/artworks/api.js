import { api, unwrap, unwrapList } from '@/lib/api';

export const artworksApi = {
  list: (params, signal) => api.get('/artworks', { params, signal }).then(unwrapList),
  mediums: (signal) => api.get('/artworks/mediums', { signal }).then(unwrap),
  get: (id, signal) => api.get(`/artworks/${id}`, { signal }).then(unwrap),
  create: (formData, onUploadProgress) =>
    api.post('/artworks', formData, { onUploadProgress, timeout: 120_000 }).then(unwrap),
  update: (id, body) => api.patch(`/artworks/${id}`, body).then(unwrap),
  remove: (id) => api.delete(`/artworks/${id}`).then(unwrap),
};
