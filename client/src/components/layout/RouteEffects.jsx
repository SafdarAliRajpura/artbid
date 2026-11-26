import { useEffect, useRef, useState } from 'react';
import { useLocation, useMatches } from 'react-router';

const DEFAULT_TITLE = 'ArtBid — Live Digital Art Auctions';

/** Sets document.title from the deepest route's handle.title. */
export function TitleManager() {
  const matches = useMatches();
  const title = [...matches].reverse().find((m) => m.handle?.title)?.handle.title;

  useEffect(() => {
    document.title = title ? `${title} · ArtBid` : DEFAULT_TITLE;
  }, [title]);

  return null;
}

/**
 * On navigation (not on first load): announce the new page title to screen readers
 * and move focus to <main> so keyboard users start at the new content.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState('');
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return undefined;
    }
    const frame = requestAnimationFrame(() => {
      setMessage(document.title);
      const main = document.getElementById('main');
      if (main) {
        main.setAttribute('tabindex', '-1');
        main.style.outline = 'none';
        main.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return (
    <p aria-live="assertive" aria-atomic="true" className="sr-only">
      {message}
    </p>
  );
}
