import { api, unwrap } from '@/lib/api';

export const contactApi = {
  /** Sends a contact-form message (saved, then emailed to the ArtBid inbox). */
  send: (body) => api.post('/contact', body).then(unwrap),
};
