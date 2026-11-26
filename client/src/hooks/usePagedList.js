import { useCallback, useEffect, useRef, useState } from 'react';
import { isCanceled } from '@/lib/api';

/**
 * "Load more" pagination. fetchPage(page, signal) must resolve to { items, meta }.
 * status: loading | loading-more | success | error
 */
export function usePagedList(fetchPage, deps) {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async (page, replace) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setStatus(replace ? 'loading' : 'loading-more');
    setError(null);

    try {
      const result = await fetchPage(page, controller.signal);
      setItems((current) => (replace ? result.items : [...current, ...result.items]));
      setMeta(result.meta);
      setStatus('success');
    } catch (err) {
      if (isCanceled(err)) return;
      setError(err);
      setStatus('error');
    }
  }, deps);

  useEffect(() => {
    load(1, true);
    return () => controllerRef.current?.abort();
  }, [load]);

  const hasMore = Boolean(meta && meta.page < meta.totalPages);

  const loadMore = useCallback(() => {
    if (meta && meta.page < meta.totalPages) load(meta.page + 1, false);
  }, [load, meta]);

  const reload = useCallback(() => load(1, true), [load]);

  const removeItem = useCallback((id) => {
    setItems((current) => current.filter((item) => item.id !== id));
    setMeta((current) => (current ? { ...current, total: Math.max(0, current.total - 1) } : current));
  }, []);

  const updateItem = useCallback((id, updater) => {
    setItems((current) => current.map((item) => (item.id === id ? updater(item) : item)));
  }, []);

  return { items, meta, status, error, hasMore, loadMore, reload, removeItem, updateItem };
}
