import { Link } from 'react-router';
import { Button, Price, Skeleton } from '@/components/ui';
import { CompactCountdown } from '@/features/auctions/Countdown';
import { aspectRatioOf } from '@/lib/media';
import { paths } from '@/routes/paths';

function featureCopy(auction) {
  if (!auction) return { eyebrow: 'New in the gallery' };
  if (auction.status === 'live') {
    return { eyebrow: 'Featured · Live now', priceLabel: auction.bidCount ? 'Current bid' : 'Starting at', timeLabel: 'Ends in', target: auction.endTime };
  }
  return { eyebrow: 'Featured · Opening soon', priceLabel: 'Starting at', timeLabel: 'Opens in', target: auction.startTime };
}

/** The headline artwork: the live auction ending soonest, else the next to open, else the newest artwork. */
function FeaturedPiece({ loading, auction, artwork }) {
  if (loading) return <Skeleton className="aspect-[4/5] w-full rounded-xl" />;

  const piece = auction?.artwork ?? artwork;
  if (!piece) return null;

  const cover = piece.coverImage ?? piece.images?.[0];
  const artist = auction?.profile ?? artwork?.profile;
  const copy = featureCopy(auction);

  return (
    <Link
      to={auction ? paths.auction(auction.id) : paths.artwork(artwork.id)}
      className="group relative block motion-safe:animate-fade-up motion-safe:[animation-delay:200ms]"
    >
      <span aria-hidden="true" className="absolute -inset-3 rounded-2xl border border-accent/25 sm:-inset-4" />
      <div
        className="relative max-h-[36rem] w-full overflow-hidden rounded-xl bg-surface-sunken shadow-frame"
        style={{ aspectRatio: aspectRatioOf(cover) }}
      >
        {cover && (
          <img
            src={cover.url}
            alt={piece.title}
            fetchPriority="high"
            decoding="async"
            className="size-full object-cover transition-transform duration-1000 ease-gallery group-hover:scale-[1.03]"
          />
        )}

        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-4 rounded-lg bg-canvas/80 p-4 backdrop-blur-md">
          <div className="min-w-0">
            <p className="eyebrow text-accent">{copy.eyebrow}</p>
            <p className="mt-1 truncate font-display text-2xl leading-tight">{piece.title}</p>
            {artist && <p className="truncate text-sm text-fg-muted">by {artist.displayName}</p>}
          </div>
          {auction && (
            <div className="shrink-0 text-right">
              <p className="eyebrow text-fg-subtle">{copy.priceLabel}</p>
              <Price value={auction.bidCount ? auction.currentPrice : auction.startingPrice} size="lg" tone="accent" />
              <p className="text-xs text-fg-subtle">
                {copy.timeLabel}{' '}
                <CompactCountdown target={copy.target} overText="now" className="font-medium text-fg" />
              </p>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

export function HomeHero({ loading, auction, artwork }) {
  return (
    <section className="grid items-center gap-14 pt-4 sm:pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
      <div>
        <p className="eyebrow text-accent motion-safe:animate-fade-up">Live digital art auctions</p>
        <h1 className="mt-5 max-w-4xl text-display-xl motion-safe:animate-fade-up motion-safe:[animation-delay:80ms]">
          Original art, <em className="gilded pr-1">won</em> in real time.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-fg-muted motion-safe:animate-fade-up motion-safe:[animation-delay:160ms]">
          Discover independent artists, follow timed auctions as they unfold, and place your bid the moment a piece
          speaks to you.
        </p>
        <div className="mt-10 flex flex-wrap gap-3 motion-safe:animate-fade-up motion-safe:[animation-delay:240ms]">
          <Button as={Link} to={paths.auctions} size="lg">
            Explore live auctions
          </Button>
          <Button as={Link} to={paths.gallery} size="lg" variant="secondary">
            Browse the gallery
          </Button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md px-4 sm:px-0 lg:max-w-none">
        <FeaturedPiece loading={loading} auction={auction} artwork={artwork} />
      </div>
    </section>
  );
}
