import { useCallback, useEffect, useRef, useState } from 'react';
import { isCanceled } from '@/lib/api';

/**
 * Recently loaded lists, so "Back" from a detail page restores every page the visitor had
 * loaded (and ScrollRestoration can put them where they were) instead of refetching page 1.
 */
const CACHE = new Map();
export const PAGED_LIST_CACHE_TTL_MS = 2 * 60_000;
const MAX_CACHED_LISTS = 20;

function readCache(key) {
  if (!key) return null;
  const entry = CACHE.get(key);
  if (!entry || Date.now() - entry.at > PAGED_LIST_CACHE_TTL_MS) return null;
  return entry;
}

function writeCache(key, items, meta) {
  CACHE.delete(key);
  CACHE.set(key, { items, meta, at: Date.now() });
  if (CACHE.size > MAX_CACHED_LISTS) CACHE.delete(CACHE.keys().next().value);
}

export const clearPagedListCache = () => CACHE.clear();

/**
 * "Load more" pagination. fetchPage(page, signal) must resolve to { items, meta }.
 * status: loading | loading-more | success | error
 * Pass `cacheKey` to restore the list instantly when the visitor comes back to it.
 */
export function usePagedList(fetchPage, deps, { cacheKey } = {}) {
  const key = cacheKey ? `${cacheKey}|${JSON.stringify(deps)}` : null;
  const [initial] = useState(() => readCache(key));
  const [items, setItems] = useState(initial?.items ?? []);
  const [meta, setMeta] = useState(initial?.meta ?? null);
  const [status, setStatus] = useState(initial ? 'success' : 'loading');
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);
  const restoredKey = useRef(initial ? key : null);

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
    // Came back to a list we still have: show it as it was, no refetch.
    if (restoredKey.current && restoredKey.current === key) {
      restoredKey.current = null;
      return () => controllerRef.current?.abort();
    }
    const cached = readCache(key);
    if (cached) {
      setItems(cached.items);
      setMeta(cached.meta);
      setStatus('success');
      setError(null);
      return () => controllerRef.current?.abort();
    }
    load(1, true);
    return () => controllerRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  // Keep the cache in step with what is on screen (including live patches and "load more").
  useEffect(() => {
    if (key && status === 'success') writeCache(key, items, meta);
  }, [key, status, items, meta]);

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

  /** Adds an item at the top (e.g. one that arrived live), never duplicating it. */
  const prependItem = useCallback((item) => {
    setItems((current) =>
      current.some((existing) => existing.id === item.id)
        ? current.map((existing) => (existing.id === item.id ? item : existing))
        : [item, ...current]
    );
  }, []);

  /** Replaces every loaded item through `updater(items)`. */
  const setAllItems = useCallback((updater) => setItems(updater), []);

  return { items, meta, status, error, hasMore, loadMore, reload, removeItem, updateItem, prependItem, setAllItems };
}
