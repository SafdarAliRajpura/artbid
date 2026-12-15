import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { auctionsApi } from '@/features/auctions/api';
import { paymentsApi } from '@/features/payments/api';
import { winnerNextStep } from '@/features/payments/paymentView';
import { Button, Price, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { useConfetti } from './useConfetti';
import { responsiveImage } from '@/lib/images';
import { ShareButton } from '@/features/share/ShareButton';
import { auctionShareText } from '@/features/share/share';

export function WinnerModal({ notification, onClose }) {
  const open = Boolean(notification);
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const auctionId = notification?.data?.auctionId;

  // Load the real auction (works for live wins and wins that happened while away)
  const details = useAsync((signal) => (auctionId ? auctionsApi.get(auctionId, signal) : Promise.resolve(null)), [auctionId]);
  // ...and where its payment stands, so a paid lot offers the receipt instead of "Pay now"
  const payment = useAsync(
    (signal) => (auctionId ? paymentsApi.forAuction(auctionId, signal) : Promise.resolve(null)),
    [auctionId]
  );
  const next = winnerNextStep(payment.data);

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
          <>
            {/* slow-turning light rays behind the prize */}
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 size-[140vmax] -translate-x-1/2 -translate-y-1/2 opacity-60 [mask-image:radial-gradient(closest-side,black,transparent_70%)]"
            >
              <div
                className="win-rays size-full"
                style={{
                  background: 'repeating-conic-gradient(from 0deg, rgb(233 207 143 / 0.16) 0deg 6deg, transparent 6deg 18deg)',
                }}
              />
            </div>

            <div className="win-reveal pointer-events-auto relative w-[min(28rem,100%)] overflow-hidden rounded-2xl border border-accent/40 bg-surface-raised text-center shadow-glow">
              {/* the prize: the artwork in a gold frame that spins in out of the dark */}
              <div data-theme="night" className="relative grid place-items-center overflow-hidden bg-canvas px-10 pb-8 pt-10">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[radial-gradient(50%_70%_at_50%_0%,rgb(255_236_200/0.22),transparent_70%)]"
                />
                <div className="win-frame relative" style={{ transformStyle: 'preserve-3d' }}>
                  <div className="frame-gold rounded-[2px] p-2.5 shadow-frame">
                    <div className="bg-paper-100 p-2.5">
                      {details.status === 'loading' ? (
                        <Skeleton className="h-40 w-52 rounded-none" />
                      ) : image ? (
                        <img
                          {...responsiveImage(image, { width: 320 })}
                          alt=""
                          className="block max-h-48 w-auto max-w-[14rem] object-cover"
                        />
                      ) : (
                        <div className="h-40 w-52 bg-surface-sunken" />
                      )}
                    </div>
                  </div>
                </div>
                <div aria-hidden="true" className="mt-5 h-3 w-40 rounded-[50%] bg-black/70 blur-md" />
              </div>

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
                  {auctionId && payment.status === 'loading' && (
                    <Skeleton className="h-12 w-full rounded-md sm:w-32" />
                  )}
                  {auctionId && next && (
                    <Button as={Link} to={paths.payment(auctionId)} onClick={onClose} size="lg">
                      {next.label}
                    </Button>
                  )}
                  {auctionId && (
                    <Button as={Link} to={paths.auction(auctionId)} onClick={onClose} variant="secondary" size="lg">
                      View auction
                    </Button>
                  )}
                  <Button variant="ghost" size="lg" onClick={onClose}>
                    Close
                  </Button>
                </div>
                {next && (
                  <p className="text-xs text-fg-subtle">
                    {next.note}
                    {next.action === 'pay' && " We've let the artist know."}
                  </p>
                )}
                {auction && !auction.artworkHidden && (
                  <ShareButton
                    type="auctions"
                    id={auction.id}
                    title={title}
                    text={auctionShareText(auction, { isWinner: true })}
                    label="Share your win"
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
