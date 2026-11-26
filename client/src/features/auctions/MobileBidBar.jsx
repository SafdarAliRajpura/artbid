import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Button, Price } from '@/components/ui';
import { formatPrice } from '@/lib/format';
import { paths } from '@/routes/paths';
import { CompactCountdown } from './Countdown';

/** true while `ref`'s element is at least partly on screen. */
function useOnScreen(ref) {
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return onScreen;
}

/**
 * On phones and tablets the bid panel sits below a tall artwork image. While it is scrolled
 * out of view, this bar keeps the price, the countdown and one clear action in reach.
 */
export function MobileBidBar({ auction, panelRef, isLeader, canBid, isGuest }) {
  const location = useLocation();
  const panelVisible = useOnScreen(panelRef);
  if (auction.status !== 'live' || panelVisible) return null;

  const hasBids = auction.bidCount > 0;

  const goToBid = () => {
    const panel = panelRef.current;
    if (!panel) return;
    panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Focus the amount once the scroll has started, without jumping the page again
    setTimeout(() => panel.querySelector('input')?.focus({ preventScroll: true }), 350);
  };

  let action = null;
  if (isGuest) {
    action = (
      <Button as={Link} to={paths.login} state={{ from: location }} size="md">
        Sign in to bid
      </Button>
    );
  } else if (canBid && isLeader) {
    action = (
      <Button variant="secondary" size="md" onClick={goToBid}>
        You're leading
      </Button>
    );
  } else if (canBid) {
    action = (
      <Button size="md" onClick={goToBid}>
        Bid {formatPrice(auction.nextMinBid)}
      </Button>
    );
  }

  return (
    <div
      role="region"
      aria-label="Quick bid"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-canvas/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_-12px_rgb(0_0_0/0.8)] motion-safe:animate-fade-up lg:hidden"
    >
      <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow text-fg-subtle">{hasBids ? 'Current bid' : 'Starting at'}</p>
          <Price value={hasBids ? auction.currentPrice : auction.startingPrice} size="lg" tone="accent" />
          <p className="text-xs text-fg-subtle">
            Ends in <CompactCountdown target={auction.endTime} className="font-medium text-fg-muted" />
          </p>
        </div>
        {action}
      </div>
    </div>
  );
}
