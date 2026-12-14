import { useCallback, useEffect, useRef, useState } from 'react';
import { isCanceled } from '@/lib/api';

const sameDeps = (a, b) => Boolean(a && b && a.length === b.length && a.every((value, i) => Object.is(value, b[i])));

/**
 * Runs loader(signal) when deps change. Aborts stale requests.
 * When a reload of the same deps fails (a retry or a background refresh), the last good data is
 * kept beside the error, so a hiccup doesn't blank the page. Data for different deps is never
 * shown under the new ones' error.
 */
export function useAsync(loader, deps) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [nonce, setNonce] = useState(0);
  const loadedDeps = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const keep = sameDeps(loadedDeps.current, deps);
    setState((current) => ({ ...current, status: 'loading', error: null }));

    loader(controller.signal)
      .then((data) => {
        loadedDeps.current = deps;
        setState({ status: 'success', data, error: null });
      })
      .catch((error) => {
        if (isCanceled(error)) return;
        if (!keep) loadedDeps.current = null;
        setState((current) => ({ status: 'error', data: keep ? current.data : null, error }));
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback(
    (updater) =>
      setState((current) => ({
        ...current,
        data: typeof updater === 'function' ? updater(current.data) : updater,
      })),
    []
  );

  return { ...state, reload, setData };
}
