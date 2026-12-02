import { useEffect, useRef, useState } from 'react';
import { readTheme } from '@/lib/theme';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

/** The site's current theme ('night' | 'day'), following the light switch as it's flipped. */
export function useSiteTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || readTheme());
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setTheme(root.dataset.theme || 'night'));
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

/** true below `px` wide (kept in step with resizes). */
export function useNarrow(px = 640) {
  const query = `(max-width: ${px - 1}px)`;
  const [narrow, setNarrow] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return undefined;
    const onChange = () => setNarrow(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [query]);
  return narrow;
}

/**
 * Mounts a three.js scene into `containerRef` once three.js has loaded (its own chunk).
 * `load` resolves to { Scene, webglAvailable }; `options` are read once.
 * status: loading | ready | unsupported | error | off (when `enabled` is false).
 */
export function useAdminScene(containerRef, load, options, { enabled = true } = {}) {
  const sceneRef = useRef(null);
  const [status, setStatus] = useState(enabled ? 'loading' : 'off');
  const theme = useSiteTheme();
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    if (!enabled) {
      setStatus('off');
      return undefined;
    }
    let cancelled = false;
    setStatus('loading');
    load()
      .then(({ Scene, webglAvailable }) => {
        if (cancelled || !containerRef.current) return;
        if (!webglAvailable()) {
          setStatus('unsupported');
          return;
        }
        sceneRef.current = new Scene(containerRef.current, {
          ...optionsRef.current,
          theme: document.documentElement.dataset.theme || 'night',
        });
        setStatus('ready');
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme, status]);

  return { sceneRef, status };
}

/** 3D is shown unless the visitor asked for less motion (then the plain version is the right one). */
export function useWants3D() {
  const reduced = usePrefersReducedMotion();
  return !reduced;
}
