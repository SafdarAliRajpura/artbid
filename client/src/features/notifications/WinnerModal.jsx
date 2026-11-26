import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { auctionsApi } from '@/features/auctions/api';
import { Button, Price, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { useConfetti } from './useConfetti';
import { responsiveImage } from '@/lib/images';

export function WinnerModal({ notification, onClose }) {
  const open = Boolean(notification);
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const auctionId = notification?.data?.auctionId;

  // Load the real auction (works for live wins and wins that happened while away)
  const details = useAsync(
    (signal) => (auctionId ? auctionsApi.get(auctionId, signal) : Promise.resolve(null)),
    [auctionId]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useConfetti(canvasRef, open);

  const auction = details.data;
  const image = auction?.artwork?.images?.[0];
  const title = auction?.artwork?.title ?? notification?.data?.title ?? 'your new artwork';
  const amount = auction?.currentPrice ?? notification?.data?.amount;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="winner-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 text-fg backdrop:bg-canvas/85 backdrop:backdrop-blur-md"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />

      <div className="pointer-events-none absolute inset-0 grid place-items-center p-4">
        {open && (
          <div className="pointer-events-auto relative w-[min(28rem,100%)] overflow-hidden rounded-2xl border border-accent/40 bg-surface-raised text-center shadow-glow motion-safe:animate-scale-in">
            {details.status === 'loading' ? (
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
            ) : image ? (
              <img {...responsiveImage(image, { width: 480 })} alt="" className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="aspect-[4/3] bg-surface-sunken" />
            )}

            <div className="space-y-4 p-8">
              <p className="eyebrow text-accent">Auction won</p>
              <h2 id="winner-title" className="text-display-md">
                <span className="gilded">Congratulations!</span>
              </h2>
              <p className="text-fg-muted">
                <span className="text-fg">“{title}”</span> is yours.
              </p>

              {amount != null && (
                <div>
                  <p className="eyebrow text-fg-subtle">Winning bid</p>
                  <Price value={amount} size="xl" tone="accent" />
                </div>
              )}

              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
                {auctionId && (
                  <Button as={Link} to={paths.auction(auctionId)} onClick={onClose} size="lg">
                    View auction
                  </Button>
                )}
                <Button variant="ghost" size="lg" onClick={onClose}>
                  Close
                </Button>
              </div>
              <p className="text-xs text-fg-subtle">We've also let the artist know.</p>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
