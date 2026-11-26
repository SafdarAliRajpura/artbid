import { api, unwrapList } from '@/lib/api';

export const usersApi = {
  myBids: (params, signal) => api.get('/users/me/bids', { params, signal }).then(unwrapList),
};
