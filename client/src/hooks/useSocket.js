import { useEffect, useRef, useState } from 'react';
import { getSocket } from '@/lib/socket';

export function useSocketConnected() {
  const socket = getSocket();
  const [connected, setConnected] = useState(socket.connected);

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    setConnected(socket.connected);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
    };
  }, [socket]);

  return connected;
}

/** Subscribes to a server event; the handler always sees the latest props/state. */
export function useSocketEvent(event, handler) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const socket = getSocket();
    const listener = (payload) => handlerRef.current(payload);
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [event]);
}

/** Joins a room now and again after every reconnect; leaves on unmount. */
export function useRoom({ join, leave, payload, enabled = true }) {
  const key = JSON.stringify(payload ?? null);

  useEffect(() => {
    if (!enabled) return undefined;
    const socket = getSocket();
    const data = JSON.parse(key);
    const doJoin = () => socket.emit(join, data);

    if (socket.connected) doJoin();
    socket.on('connect', doJoin);

    return () => {
      socket.off('connect', doJoin);
      socket.emit(leave, data);
    };
  }, [join, leave, key, enabled]);
}
