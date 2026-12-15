import { api, unwrap, unwrapList } from '@/lib/api';

export const artworksApi = {
  list: (params, signal) => api.get('/artworks', { params, signal }).then(unwrapList),
  mediums: (signal) => api.get('/artworks/mediums', { signal }).then(unwrap),
  /** Colour Match: { colours: 'b23a30,2f5d8a', medium?, status?, limit? } → ranked works */
  byColour: (params, signal) => api.get('/artworks/by-colour', { params, signal }).then(unwrapList),
  get: (id, signal) => api.get(`/artworks/${id}`, { signal }).then(unwrap),
  create: (formData, onUploadProgress) =>
    api.post('/artworks', formData, { onUploadProgress, timeout: 120_000 }).then(unwrap),
  update: (id, body) => api.patch(`/artworks/${id}`, body).then(unwrap),
  remove: (id) => api.delete(`/artworks/${id}`).then(unwrap),

  // process stages (each call returns the whole artwork)
  addStage: (id, formData) => api.post(`/artworks/${id}/process`, formData, { timeout: 120_000 }).then(unwrap),
  updateStage: (id, stageId, body) => api.patch(`/artworks/${id}/process/${stageId}`, body).then(unwrap),
  reorderStages: (id, ids) => api.put(`/artworks/${id}/process/order`, { ids }).then(unwrap),
  removeStage: (id, stageId) => api.delete(`/artworks/${id}/process/${stageId}`).then(unwrap),
};
