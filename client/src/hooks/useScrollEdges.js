import { useEffect, useRef, useState } from 'react';

const FADE = '1.5rem';

/**
 * For a row that scrolls sideways: whether there is more to see at its start and end. Returns a
 * ref for the scrolling element and a style that drives the `scroll-fade-x` utility, so the row
 * fades out only at the edge that hides something.
 */
export function useScrollEdges() {
  const ref = useRef(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const next = { start: el.scrollLeft > 1, end: el.scrollLeft < max - 1 };
      setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    // the row's own size, and its content (counts that load later, options that come and go)
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    resize?.observe(el);
    const mutation = typeof MutationObserver === 'function' ? new MutationObserver(update) : null;
    mutation?.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      el.removeEventListener('scroll', update);
      resize?.disconnect();
      mutation?.disconnect();
    };
  }, []);

  return {
    ref,
    edges,
    style: { '--fade-start': edges.start ? FADE : '0px', '--fade-end': edges.end ? FADE : '0px' },
  };
}
