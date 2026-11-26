import { io } from 'socket.io-client';
import { api, unwrap } from '@/lib/api';

let socket = null;

/**
 * One shared connection. In dev it is same-origin (Vite proxy) and the cookie identifies the user.
 * In production it connects straight to the API host, so it authenticates with a short-lived
 * socket token fetched through the same-origin /api proxy before every (re)connection.
 */
export function getSocket() {
  if (!socket) {
    socket = io(import.meta.env.VITE_SOCKET_URL || undefined, {
      withCredentials: true,
      reconnectionDelayMax: 10_000,
      auth: (cb) => {
        api
          .get('/auth/socket-token')
          .then((res) => cb({ token: unwrap(res).token ?? undefined }))
          .catch(() => cb({}));
      },
    });
  }
  return socket;
}

/** Re-handshake so the server sees the new identity (after sign in/out). */
export function reconnectSocket() {
  if (!socket) return;
  socket.disconnect();
  socket.connect();
}
