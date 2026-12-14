import { api, unwrap, unwrapList } from '@/lib/api';

export const usersApi = {
  myBids: (params, signal) => api.get('/users/me/bids', { params, signal }).then(unwrapList),
  myBidsSummary: (signal) => api.get('/users/me/bids/summary', { signal }).then(unwrap),
};
