import { Link } from 'react-router';
import { aspectRatioOf, mediumLabel } from '@/lib/media';
import { paths } from '@/routes/paths';
import { SIZES } from '@/lib/images';
import { artLinkProps } from '@/lib/viewTransition';
import { ProgressiveImage } from '@/components/layout/ProgressiveImage';
import { cn } from '@/lib/cn';
import { artworkStatusStyle, isUpcomingLot } from '@/features/artworks/status';

/** How far forward (+) or back (−) each piece hangs, for the scroll parallax; a fixed pattern so it never reshuffles. */
const DEPTHS = [0.55, -0.35, 0.9, -0.7, 0.25, -0.9, 0.7, -0.15, 0.4, -0.55, 1, -0.4];

/** A frameless, art-first tile with a museum-style wall label. Clicking the image opens quick view. */
export function SalonPiece({ artwork, index = 0, onQuickView, note }) {
  const cover = artwork.coverImage ?? artwork.images?.[0];
  const artist = artwork.profile?.displayName;
  const inAuction = artwork.status === 'in_auction';
  const upcoming = isUpcomingLot(artwork);
  const sold = artwork.status === 'sold';

  return (
    <figure className="group motion-safe:animate-fade-up" style={{ animationDelay: `${(index % 12) * 45}ms` }}>
      <div className="depth-parallax" style={{ '--depth': DEPTHS[index % DEPTHS.length] }}>
        <div
          className="relative overflow-hidden rounded-[3px] bg-surface-sunken shadow-frame ring-1 ring-white/5 transition-[box-shadow,transform] duration-500 ease-gallery group-hover:-translate-y-1 group-hover:ring-accent/30"
          style={{ aspectRatio: aspectRatioOf(cover) }}
        >
          <button
            type="button"
            onClick={() => onQuickView(index)}
            data-cursor="View"
            aria-label={`Quick view: ${artwork.title}${artist ? ` by ${artist}` : ''}`}
            className="block size-full cursor-zoom-in focus-visible:outline-offset-[-3px]"
          >
            {cover && (
              <ProgressiveImage
                image={cover}
                sizes={SIZES.salon}
                className="size-full object-cover transition-[transform,opacity] duration-[900ms] ease-gallery group-hover:scale-[1.045]"
              />
            )}
          </button>

          {/* hover veil */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 flex h-1/2 items-end justify-center bg-gradient-to-t from-black/70 via-black/20 to-transparent pb-4 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          >
            <span className="translate-y-2 pointer-fine:hidden rounded-full border border-white/25 bg-black/40 px-4 py-1.5 text-xs font-medium tracking-wide text-white md:backdrop-blur-md transition-transform duration-500 ease-gallery group-hover:translate-y-0">
              Quick view
            </span>
          </div>

          {inAuction && (
            <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-canvas/90 px-2 py-1 md:bg-canvas/75 text-2xs font-semibold uppercase tracking-wider text-accent md:backdrop-blur-md sm:left-3 sm:top-3 sm:px-2.5">
              <span
                className={cn('size-1.5 rounded-full', upcoming ? 'bg-info' : cn('motion-safe:animate-live-pulse', artworkStatusStyle('in_auction').dot))}
                aria-hidden="true"
              />
              {upcoming ? 'Upcoming' : 'On the block'}
            </span>
          )}
        </div>

        <figcaption className="mt-2.5 flex items-start justify-between gap-2 px-0.5 sm:mt-3.5 sm:gap-3">
          <div className="min-w-0">
            <Link
              to={paths.artwork(artwork.id)}
              {...artLinkProps(cover)}
              className="line-clamp-2 font-display text-base leading-snug text-fg transition-colors hover:text-accent sm:text-xl"
            >
              {artwork.title}
            </Link>
            <p className="mt-0.5 truncate text-xs text-fg-muted sm:text-sm">
              {artist}
              {artwork.year ? `, ${artwork.year}` : ''}
            </p>
            <p className="mt-1 truncate text-2xs uppercase tracking-[0.14em] text-fg-subtle">
              {mediumLabel(artwork.medium)}
            </p>
            {note && <p className="mt-1 truncate text-xs text-accent">{note}</p>}
          </div>
          {sold && (
            // The gallery convention: a red dot on the label means the work has sold (with the word, never colour alone)
            <span className="mt-1.5 flex shrink-0 items-center gap-1.5 text-xs text-fg-subtle sm:mt-2">
              <span className={cn('size-2.5 rounded-full ring-4 ring-danger/15', artworkStatusStyle('sold').dot)} aria-hidden="true" />
              Sold
            </span>
          )}
        </figcaption>
      </div>
    </figure>
  );
}
