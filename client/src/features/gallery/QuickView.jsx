import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui';
import { ArtworkStatusBadge } from '@/features/artworks/ArtworkStatusBadge';
import { auctionStatusOf, isUpcomingLot } from '@/features/artworks/status';
import { mediumLabel } from '@/lib/media';
import { paths } from '@/routes/paths';
import { cn } from '@/lib/cn';
import { responsiveImage, SIZES } from '@/lib/images';

function NavButton({ direction, onClick, disabled }) {
  const isPrev = direction === 'prev';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={isPrev ? 'Previous artwork' : 'Next artwork'}
      className={cn(
        'absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-md transition-[opacity,border-color,color] duration-200 hover:border-accent/60 hover:text-accent disabled:pointer-events-none disabled:opacity-20',
        isPrev ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
      )}
    >
      <span aria-hidden="true" className="text-lg leading-none">
        {isPrev ? '←' : '→'}
      </span>
    </button>
  );
}

function dimensionsLabel(d) {
  if (!d?.width || !d?.height) return null;
  return `${d.width} × ${d.height} ${d.unit ?? ''}`.trim();
}

/** Full-screen lightbox for browsing the collection without leaving the gallery. */
export function QuickView({ items, index, onClose, onNavigate, hasMore, onLoadMore }) {
  const ref = useRef(null);
  const [imageIndex, setImageIndex] = useState(0);
  const open = index !== null && index !== undefined && Boolean(items[index]);
  const artwork = open ? items[index] : null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return undefined;
    // Native modals don't stop the page behind from scrolling everywhere.
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [open]);

  // Reset to the cover whenever the artwork changes.
  useEffect(() => setImageIndex(0), [artwork?.id]);

  // Fetch the next page in the background when browsing reaches the end.
  useEffect(() => {
    if (open && hasMore && index >= items.length - 2) onLoadMore?.();
  }, [open, hasMore, index, items.length, onLoadMore]);

  const go = (delta) => {
    const next = index + delta;
    if (next >= 0 && next < items.length) onNavigate(next);
  };

  const images = artwork?.images?.length ? artwork.images : artwork?.coverImage ? [artwork.coverImage] : [];
  const image = images[imageIndex] ?? images[0];
  const dims = dimensionsLabel(artwork?.dimensions);

  return (
    <dialog
      ref={ref}
      aria-label={artwork ? `${artwork.title} — quick view` : 'Quick view'}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          go(-1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          go(1);
        }
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 text-fg backdrop:bg-black/90 backdrop:backdrop-blur-sm open:motion-safe:animate-fade-in"
    >
      {artwork && (
        <div className="grid h-full grid-rows-[minmax(0,58dvh)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_25rem] lg:grid-rows-1">
          {/* stage */}
          <div
            className="relative flex items-center justify-center bg-[radial-gradient(60%_60%_at_50%_45%,rgb(201_162_77/0.08),transparent_70%)] px-14 py-6 sm:px-20 sm:py-10"
            onClick={(event) => {
              if (event.target === event.currentTarget) onClose();
            }}
          >
            {image && (
              <img
                key={image.url}
                {...responsiveImage(image, { sizes: SIZES.stage })}
                alt={artwork.title}
                className="max-h-full max-w-full rounded-[2px] object-contain shadow-frame motion-safe:animate-scale-in"
              />
            )}
            <NavButton direction="prev" onClick={() => go(-1)} disabled={index <= 0} />
            <NavButton direction="next" onClick={() => go(1)} disabled={index >= items.length - 1} />
            <p className="eyebrow absolute bottom-3 left-1/2 -translate-x-1/2 tabular-nums text-white/50 lg:bottom-5">
              {index + 1} / {items.length}
              {hasMore ? '+' : ''}
            </p>
          </div>

          {/* details */}
          <aside className="overflow-y-auto border-t border-line bg-surface p-6 sm:p-8 lg:border-l lg:border-t-0">
            <div className="flex items-start justify-between gap-4">
              <ArtworkStatusBadge status={artwork.status} auctionStatus={auctionStatusOf(artwork)} />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick view"
                className="-mr-2 -mt-2 grid size-10 place-items-center rounded-full text-fg-muted transition-colors hover:bg-hover hover:text-fg"
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <h2 className="mt-4 text-display-md">{artwork.title}</h2>
            {artwork.profile && (
              <p className="mt-2 text-fg-muted">
                by{' '}
                <Link to={paths.artist(artwork.profile.slug)} className="text-fg underline-offset-4 hover:text-accent hover:underline">
                  {artwork.profile.displayName}
                </Link>
                {artwork.profile.isVerified && <span className="ml-2 text-xs text-accent">✓ Verified</span>}
              </p>
            )}

            <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line py-5 text-sm">
              <div>
                <dt className="eyebrow text-fg-subtle">Medium</dt>
                <dd className="mt-1">{mediumLabel(artwork.medium)}</dd>
              </div>
              {artwork.year && (
                <div>
                  <dt className="eyebrow text-fg-subtle">Year</dt>
                  <dd className="mt-1 tabular-nums">{artwork.year}</dd>
                </div>
              )}
              {dims && (
                <div>
                  <dt className="eyebrow text-fg-subtle">Dimensions</dt>
                  <dd className="mt-1 tabular-nums">{dims}</dd>
                </div>
              )}
              <div>
                <dt className="eyebrow text-fg-subtle">Edition</dt>
                <dd className="mt-1">One of one</dd>
              </div>
            </dl>

            {artwork.description && (
              <p className="mt-5 line-clamp-6 whitespace-pre-line text-fg-muted">{artwork.description}</p>
            )}

            {artwork.tags?.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Tags">
                {artwork.tags.map((tag) => (
                  <li key={tag} className="rounded-full border border-line-strong px-3 py-1 text-xs text-fg-muted">
                    #{tag}
                  </li>
                ))}
              </ul>
            )}

            {images.length > 1 && (
              <div className="mt-6 flex gap-2" role="group" aria-label="Artwork images">
                {images.map((img, i) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => setImageIndex(i)}
                    aria-label={`Show image ${i + 1}`}
                    aria-pressed={i === imageIndex}
                    className={cn(
                      'size-14 overflow-hidden rounded-sm ring-1 transition',
                      i === imageIndex ? 'ring-2 ring-accent' : 'opacity-60 ring-line-strong hover:opacity-100'
                    )}
                  >
                    <img {...responsiveImage(img, { width: 56 })} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-8 flex flex-col gap-3">
              <Button as={Link} to={paths.artwork(artwork.id)} size="lg" fullWidth>
                {artwork.status !== 'in_auction' ? 'View full details' : isUpcomingLot(artwork) ? 'View the upcoming lot' : 'View & place a bid'}
              </Button>
              {artwork.profile && (
                <Button as={Link} to={paths.artist(artwork.profile.slug)} variant="secondary" fullWidth>
                  More from {artwork.profile.displayName}
                </Button>
              )}
            </div>
            <p className="mt-4 text-center text-xs text-fg-subtle">Use ← → to browse · Esc to close</p>
          </aside>
        </div>
      )}
    </dialog>
  );
}
