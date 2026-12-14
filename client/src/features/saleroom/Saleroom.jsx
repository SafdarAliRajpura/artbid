import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { serverNow } from '@/lib/clock';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';

const OPEN = ['scheduled', 'live'];

/**
 * "Enter the 3D saleroom": a full-screen WebGL auction hall layered over the auction page.
 * The page keeps owning all live state (sockets, bids, countdown); this view only renders it.
 * `children` is the page's own bid panel, so bidding rules and messages are identical.
 */
export function Saleroom({ auction, liveBids, myBidderId, viewers, onExit, children }) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const exitRef = useRef(null);
  const roomRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const [state, setState] = useState('loading'); // loading | ready | unsupported | error
  const [panelOpen, setPanelOpen] = useState(true);

  // Bids already on screen when we walk in don't raise paddles; only new ones do
  const seenBids = useRef(new Set(liveBids.map((b) => b.id)));
  const previousStatus = useRef(auction.status);
  const auctionRef = useRef(auction);
  auctionRef.current = auction;

  // Build the scene once (three.js is loaded only now, on entering)
  useEffect(() => {
    let cancelled = false;
    import('./SaleroomScene')
      .then(({ SaleroomScene, webglAvailable }) => {
        if (cancelled || !containerRef.current) return;
        if (!webglAvailable()) {
          setState('unsupported');
          return;
        }
        let loaded = false;
        const ready = () => {
          if (!loaded && !cancelled) {
            loaded = true;
            setState('ready');
          }
        };
        sceneRef.current = new SaleroomScene(containerRef.current, {
          auction: auctionRef.current,
          now: serverNow,
          reducedMotion,
          onProgress: ready,
        });
        setTimeout(ready, 4000); // never wait forever on a slow artwork image
        if (import.meta.env.DEV) window.__saleroom = sceneRef.current; // manual testing only
      })
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // reducedMotion is read once on entry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Price, clock, leader → the big screen; ended → the hammer falls
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.update(auction);
    if (OPEN.includes(previousStatus.current) && auction.status === 'ended') scene.hammer({ sold: auction.bidCount > 0 });
    previousStatus.current = auction.status;
  }, [auction, state]);

  // New bids raise paddles in the audience, oldest first
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const fresh = liveBids.filter((b) => !seenBids.current.has(b.id)).reverse();
    for (const b of fresh) {
      seenBids.current.add(b.id);
      scene.bid({
        amount: b.amount,
        bidderId: b.bidder?.id,
        bidderName: b.bidder?.name,
        mine: Boolean(myBidderId && b.bidder?.id === myBidderId),
      });
    }
  }, [liveBids, myBidderId, state]);

  // The panel covers part of the room (right side on desktop, bottom sheet on phones):
  // keep the stage centred in the space that's left
  const panelRef = useRef(null);
  useEffect(() => {
    const scene = sceneRef.current;
    const panel = panelRef.current;
    if (!scene || !panel) return undefined;
    const wide = window.matchMedia('(min-width: 1024px)');
    const apply = () => {
      const sheet = panel.getBoundingClientRect();
      scene.setInsetRight(wide.matches && panelOpen ? 464 : 0);
      scene.setInsetBottom(!wide.matches ? Math.max(0, window.innerHeight - sheet.top) : 0);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(panel);
    wide.addEventListener('change', apply);
    const settle = setTimeout(apply, 550); // after the sheet's slide transition
    return () => {
      observer.disconnect();
      wide.removeEventListener('change', apply);
      clearTimeout(settle);
    };
  }, [panelOpen, state]);

  // Escape leaves; the page underneath doesn't scroll while the saleroom is open
  useEffect(() => {
    exitRef.current?.focus();
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.target.closest?.('input, textarea, select')) return;
      onExit();
    };
    window.addEventListener('keydown', onKey);
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      html.style.overflow = previous;
    };
  }, [onExit]);

  // The saleroom covers the whole screen, so the page behind it (header, footer, the rest of
  // the room) is made inert: Tab and screen readers stay in here. Dialogs (the winner pop-up)
  // and live regions (toasts) are left alone so they still work and are still announced.
  useEffect(() => {
    const changed = [];
    for (let node = roomRef.current; node?.parentElement && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling === node || sibling.inert || sibling.matches('dialog, [aria-live], script, style')) continue;
        sibling.inert = true;
        changed.push(sibling);
      }
    }
    return () => changed.forEach((el) => (el.inert = false));
  }, []);

  const title = auction.artwork?.title;

  return (
    <div
      ref={roomRef}
      data-theme="night"
      role="region"
      aria-label={`3D saleroom: ${title ?? 'auction'}`}
      className="fixed inset-0 z-[70] overflow-hidden bg-canvas text-fg"
    >
      <h1 className="sr-only">3D saleroom: {title ?? 'auction'}</h1>
      <div ref={containerRef} aria-hidden="true" className="absolute inset-0" />

      {/* the curtain rises once the room is ready */}
      {!reducedMotion && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
          {['left-0 origin-left', 'right-0 origin-right'].map((side, i) => (
            <div
              key={side}
              className={cn('absolute inset-y-0 w-1/2 transition-transform duration-[1400ms] ease-gallery', side)}
              style={{
                background: 'repeating-linear-gradient(90deg, #3a1519 0 26px, #2c0f12 26px 52px)',
                boxShadow: i ? 'inset 18px 0 40px rgb(0 0 0 / 0.5)' : 'inset -18px 0 40px rgb(0 0 0 / 0.5)',
                transform: state === 'ready' ? `translateX(${i ? '' : '-'}102%)` : 'none',
              }}
            />
          ))}
        </div>
      )}

      {state === 'loading' && (
        <div className="absolute inset-0 z-20 grid place-items-center">
          <p className="eyebrow text-accent motion-safe:animate-pulse">Raising the curtain…</p>
        </div>
      )}

      {(state === 'unsupported' || state === 'error') && (
        <div className="absolute inset-0 z-20 grid place-items-center p-6 text-center">
          <div className="max-w-sm space-y-4">
            <p className="font-display text-3xl">The saleroom needs 3D graphics</p>
            <p className="text-sm text-fg-muted">
              {state === 'unsupported'
                ? "This browser or device can't show WebGL. The classic room has everything you need to follow and bid."
                : "We couldn't open the 3D saleroom just now."}
            </p>
            <Button onClick={onExit}>Back to the classic room</Button>
          </div>
        </div>
      )}

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-4 bg-gradient-to-b from-canvas/90 to-transparent px-4 py-4 sm:px-6">
        <Button ref={exitRef} variant="secondary" size="sm" onClick={onExit}>
          <span aria-hidden="true">←</span> Leave the saleroom
        </Button>
        <div className="hidden min-w-0 text-center sm:block">
          <p className="eyebrow text-accent">The saleroom</p>
          <p className="truncate font-display text-xl">{title}</p>
        </div>
        <p className="text-right text-xs text-fg-muted">
          {viewers > 1 && <span className="block text-fg">{viewers} in the room</span>}
          <span className="hidden pointer-fine:inline">Drag to look around · scroll to lean in</span>
          <span className="pointer-fine:hidden">Drag to look · pinch to lean in</span>
        </p>
      </div>

      {/* the bid panel: a side card on desktop, a bottom sheet on phones */}
      <div
        ref={panelRef}
        className={cn(
          'absolute z-30 flex flex-col transition-transform duration-500 ease-gallery',
          'inset-x-0 bottom-0 max-h-[50dvh] rounded-t-3xl border-t border-line bg-canvas/88 backdrop-blur-md',
          'lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-24 lg:max-h-none lg:w-[440px] lg:rounded-3xl lg:border',
          !panelOpen && 'translate-y-[calc(100%-3.25rem)] lg:translate-x-[calc(100%+1.5rem)] lg:translate-y-0'
        )}
      >
        <button
          type="button"
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
          className="flex h-13 shrink-0 items-center justify-between px-5 text-sm text-fg-muted transition-colors hover:text-fg"
        >
          <span className="eyebrow">{auction.status === 'live' ? 'Bid from your seat' : 'Lot details'}</span>
          <span aria-hidden="true">{panelOpen ? '▾' : '▴'}</span>
          <span className="sr-only">{panelOpen ? 'Hide the bid panel' : 'Show the bid panel'}</span>
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5">{children}</div>
      </div>

      {/* desktop: bring the panel back after hiding it */}
      {!panelOpen && (
        <Button size="sm" className="absolute bottom-6 right-6 z-30 hidden lg:inline-flex" onClick={() => setPanelOpen(true)}>
          Show bid panel
        </Button>
      )}
    </div>
  );
}
