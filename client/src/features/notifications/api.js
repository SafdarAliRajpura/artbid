import { api, unwrap } from '@/lib/api';

export const notificationsApi = {
  list: (params, signal) => api.get('/notifications', { params, signal }).then((r) => ({ items: r.data.data, meta: r.data.meta })),
  unreadCount: (signal) => api.get('/notifications/unread-count', { signal }).then(unwrap),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then(unwrap),
  markAllRead: () => api.patch('/notifications/read-all').then(unwrap),
};
