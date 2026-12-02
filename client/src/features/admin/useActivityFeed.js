import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocketEvent } from '@/hooks/useSocket';
import { getSocket } from '@/lib/socket';
import { adminApi } from './api';
import { mergeActivity } from './adminMath';

const keyOf = (item) => `${item.type}|${item.title}|${item.at}`;

/**
 * The dashboard's activity feed: the recent history from the API, then live items from the
 * admin socket channel as they happen. `onItem(item)` sees every live item (to bump numbers).
 * Newly arrived items are in `fresh` for a few seconds (for their entrance highlight).
 */
export function useActivityFeed({ onItem } = {}) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [fresh, setFresh] = useState(() => new Set());
  const onItemRef = useRef(onItem);
  onItemRef.current = onItem;

  const load = useCallback(() => {
    const controller = new AbortController();
    adminApi
      .activity(controller.signal)
      .then((list) => {
        setItems((current) => list.reduceRight((acc, item) => mergeActivity(acc, item), current.length ? current : []));
        setStatus('success');
      })
      .catch(() => setStatus((s) => (s === 'success' ? s : 'error')));
    return () => controller.abort();
  }, []);

  useEffect(() => load(), [load]);

  // the socket may have connected as a guest before sign-in: make sure this one is the admin's
  useEffect(() => {
    getSocket();
  }, []);

  useSocketEvent('admin:activity', (item) => {
    const key = keyOf(item);
    setItems((current) => mergeActivity(current, item));
    setFresh((s) => new Set(s).add(key));
    setTimeout(
      () =>
        setFresh((s) => {
          const next = new Set(s);
          next.delete(key);
          return next;
        }),
      4000
    );
    onItemRef.current?.(item);
  });

  // after a reconnect, fill any gap with the history
  useSocketEvent('connect', () => load());

  return { items, status, fresh };
}
