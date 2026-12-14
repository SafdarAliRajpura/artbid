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

/** `incoming` without anything already in `current` (or repeated within itself), by id. */
export function appendNew(current, incoming) {
  const seen = new Set(current.map((item) => item.id));
  const fresh = incoming.filter((item) => !seen.has(item.id) && seen.add(item.id));
  return fresh.length ? [...current, ...fresh] : current;
}

/**
 * Which page to ask for next on a page-numbered list. Items removed here since loading (and
 * removed on the server too) shift the server's pages back, so `meta.page + 1` would skip them;
 * counting what is loaded never asks too far ahead, and appendNew drops any overlap.
 */
export function nextPageFor(meta, loadedCount) {
  const next = meta.page + 1;
  return meta.limit ? Math.min(next, Math.floor(loadedCount / meta.limit) + 1) : next;
}

/**
 * "Load more" pagination. fetchPage(page, signal, cursor) must resolve to { items, meta }.
 * Feeds that return `meta.nextCursor` are paged by cursor: pass `cursor` ({ before } or {}) on to
 * the API. Others are paged by number. Either way, an item already on screen is never added twice.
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
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async (page, replace, cursor = {}) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setStatus(replace ? 'loading' : 'loading-more');
    setError(null);

    try {
      let result = await fetchPage(page, controller.signal, cursor);
      let merged = replace ? appendNew([], result.items) : appendNew(itemsRef.current, result.items);
      // A page-numbered "load more" that mostly overlapped what is shown: fetch the next one too
      const added = merged.length - (replace ? 0 : itemsRef.current.length);
      const half = result.meta?.limit ? result.meta.limit / 2 : 0;
      if (!replace && !cursor.before && added < half && result.meta && result.meta.page < result.meta.totalPages) {
        result = await fetchPage(result.meta.page + 1, controller.signal, {});
        merged = appendNew(merged, result.items);
      }
      itemsRef.current = merged;
      setItems(merged);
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

  const byCursor = Boolean(meta && 'nextCursor' in meta);
  const hasMore = Boolean(meta && (byCursor ? meta.nextCursor : meta.page < meta.totalPages));

  const loadMore = useCallback(() => {
    if (!hasMore) return;
    if (byCursor) load(meta.page + 1, false, { before: meta.nextCursor });
    else load(nextPageFor(meta, itemsRef.current.length), false);
  }, [load, meta, hasMore, byCursor]);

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

  /** Adjusts the list's meta in place (e.g. a count the page shows). */
  const patchMeta = useCallback((updater) => setMeta((current) => (current ? updater(current) : current)), []);

  return {
    items,
    meta,
    status,
    error,
    hasMore,
    loadMore,
    reload,
    removeItem,
    updateItem,
    prependItem,
    setAllItems,
    patchMeta,
  };
}
