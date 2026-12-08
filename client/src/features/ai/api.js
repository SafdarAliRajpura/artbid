import { api, unwrap } from '@/lib/api';

/** The AI can take a while to look at a photo: AI calls wait up to 90 seconds. */
const AI_TIMEOUT = 90_000;

export const aiApi = {
  /** Title ideas, a description, the medium and tags, drafted from a photo of the work. */
  draft: (file) => {
    const data = new FormData();
    data.append('image', file);
    return api.post('/ai/draft', data, { timeout: AI_TIMEOUT }).then(unwrap);
  },
  curatorNote: (artworkId, signal) =>
    api.get(`/artworks/${artworkId}/curator-note`, { signal, timeout: AI_TIMEOUT }).then(unwrap),
  priceGuide: (medium, signal) => api.get('/ai/price-guide', { params: { medium }, signal }).then(unwrap),
  search: (q, signal) => api.post('/ai/search', { q }, { signal, timeout: AI_TIMEOUT }).then(unwrap),
  /** "Ask about this work": an answer and 2-3 follow-up questions. `history` is the last few turns. */
  ask: (artworkId, question, history) =>
    api.post(`/artworks/${artworkId}/ask`, { question, history }, { timeout: AI_TIMEOUT }).then(unwrap),
  /** The description and curator's note in another language (made once, then kept). */
  translation: (artworkId, lang, signal) =>
    api.get(`/artworks/${artworkId}/translation`, { params: { lang }, signal, timeout: AI_TIMEOUT }).then(unwrap),
};
