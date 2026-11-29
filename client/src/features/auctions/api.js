import { api, unwrap, unwrapList } from '@/lib/api';
import { syncServerClock } from '@/lib/clock';

/** Runs a request and uses its meta.serverTime to correct the local clock. */
async function timed(makeRequest) {
  const startedAt = Date.now();
  const response = await makeRequest();
  const timing = response.prefetchTiming; // set when the response was fetched early by the boot loader
  syncServerClock(response.data.meta?.serverTime, timing?.startedAt ?? startedAt, timing?.endedAt);
  return response;
}

export const auctionsApi = {
  list: (params, signal) => timed(() => api.get('/auctions', { params, signal })).then(unwrapList),
  get: (id, signal) => timed(() => api.get(`/auctions/${id}`, { signal })).then(unwrap),
  create: (body) => api.post('/auctions', body).then(unwrap),
  cancel: (id) => api.patch(`/auctions/${id}/cancel`).then(unwrap),
  bids: (id, params, signal) => api.get(`/auctions/${id}/bids`, { params, signal }).then(unwrapList),
  placeBid: (id, amount) => api.post(`/auctions/${id}/bids`, { amount }).then(unwrap),
};
