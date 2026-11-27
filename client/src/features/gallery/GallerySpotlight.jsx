import { Link } from 'react-router';
import { Price, Skeleton } from '@/components/ui';
import { CompactCountdown } from '@/features/auctions/Countdown';
import { aspectRatioOf, mediumLabel } from '@/lib/media';
import { paths } from '@/routes/paths';
import { responsiveImage, SIZES } from '@/lib/images';
import { artLinkProps } from '@/lib/viewTransition';

const GOLD_FRAME = 'linear-gradient(135deg, #e9cf8f, #c9a24d 35%, #85672c 68%, #c9a24d)';

function Stat({ value, label }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="eyebrow mt-2 text-fg-subtle">{label}</dt>
      <dd className="font-display text-4xl leading-none text-fg lining-nums tabular-nums sm:text-5xl">{value ?? '—'}</dd>
    </div>
  );
}

function SpotlightPiece({ auction, artwork }) {
  const piece = auction?.artwork ?? artwork;
  if (!piece) return null;

  const cover = piece.coverImage ?? piece.images?.[0];
  const artist = auction?.profile ?? artwork?.profile;
  const isLive = auction?.status === 'live';
  const to = auction ? paths.auction(auction.id) : paths.artwork(artwork.id);

  return (
    <Link to={to} {...artLinkProps(cover)} className="group relative mx-auto block w-full max-w-md lg:max-w-none [perspective:1400px]">
      <div
        className="relative mx-auto w-[86%] transition-transform duration-1000 ease-gallery motion-safe:lg:[transform:rotateY(-8deg)_rotateX(2deg)] motion-safe:lg:group-hover:[transform:none]"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className="rounded-[2px] p-2.5 shadow-frame sm:p-3" style={{ background: GOLD_FRAME }}>
          <div className="bg-paper-100 p-3 sm:p-4">
            <div className="max-h-[30rem] overflow-hidden bg-surface-sunken" style={{ aspectRatio: aspectRatioOf(cover) }}>
              {cover && (
                <img {...responsiveImage(cover, { sizes: SIZES.hero })} alt={piece.title} fetchPriority="high" decoding="async" className="size-full object-cover" />
              )}
            </div>
          </div>
        </div>
        {/* floor shadow */}
        <div aria-hidden="true" className="absolute -bottom-8 left-1/2 h-6 w-4/5 -translate-x-1/2 rounded-[50%] bg-black/60 blur-xl" />
      </div>

      {/* museum wall label */}
      <div className="relative mx-auto -mt-10 w-[78%] rounded-lg border border-line-strong bg-canvas/85 p-4 shadow-card backdrop-blur-md sm:ml-0 sm:w-72 lg:absolute lg:-bottom-6 lg:-left-4 lg:mt-0">
        <p className="eyebrow flex items-center gap-2 text-accent">
          {isLive && <span className="size-1.5 rounded-full bg-live motion-safe:animate-live-pulse" aria-hidden="true" />}
          {auction ? (isLive ? 'Now on the block' : 'Opening soon') : 'Newly hung'}
        </p>
        <p className="mt-1.5 truncate font-display text-2xl leading-tight">{piece.title}</p>
        <p className="truncate text-sm text-fg-muted">
          {artist?.displayName}
          {piece.medium ? ` · ${mediumLabel(piece.medium)}` : ''}
        </p>
        {auction && (
          <div className="mt-3 flex items-end justify-between gap-3 border-t border-line pt-3">
            <div>
              <p className="eyebrow text-fg-subtle">{auction.bidCount ? 'Current bid' : 'Starting at'}</p>
              <Price value={auction.bidCount ? auction.currentPrice : auction.startingPrice} size="lg" tone="accent" />
            </div>
            <p className="text-right text-xs text-fg-subtle">
              {isLive ? 'Ends in' : 'Opens in'}
              <br />
              <CompactCountdown
                target={isLive ? auction.endTime : auction.startTime}
                overText="now"
                className="text-sm font-medium text-fg"
              />
            </p>
          </div>
        )}
      </div>
    </Link>
  );
}

/** Exhibition-poster header: title, collection stats and one spotlit work over its own blurred colours. */
export function GallerySpotlight({ loading, auction, artwork, stats }) {
  const piece = auction?.artwork ?? artwork;
  const cover = piece?.coverImage ?? piece?.images?.[0];

  return (
    <section className="relative isolate overflow-hidden rounded-3xl border border-line">
      {cover && (
        <img
          {...responsiveImage(cover, { width: 96 })}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 size-full scale-125 object-cover opacity-35 blur-3xl saturate-150"
        />
      )}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-canvas/70 via-canvas/85 to-canvas lg:bg-gradient-to-r lg:from-canvas lg:via-canvas/90 lg:to-canvas/40" />

      <div className="grid items-center gap-12 px-5 py-10 sm:px-10 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-14 lg:py-16">
        <div>
          <p className="eyebrow text-accent motion-safe:animate-fade-up">The gallery · Now showing</p>
          <h1 className="mt-4 text-display-lg motion-safe:animate-fade-up motion-safe:[animation-delay:80ms]">
            Original works, <em className="gilded pr-1">one of one.</em>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-fg-muted motion-safe:animate-fade-up motion-safe:[animation-delay:160ms]">
            Wander the collection — live auction lots, works waiting for their moment, and pieces that have already
            found a home.
          </p>
          <dl className="mt-9 flex flex-wrap gap-x-10 gap-y-6 motion-safe:animate-fade-up motion-safe:[animation-delay:240ms]">
            <Stat value={stats?.works} label={stats?.works === 1 ? 'Work' : 'Works'} />
            <Stat value={stats?.artists} label={stats?.artists === 1 ? 'Artist' : 'Artists'} />
            <Stat value={stats?.live} label="Live now" />
          </dl>
        </div>

        <div className="pb-6 lg:pb-0">
          {loading ? (
            <Skeleton className="mx-auto aspect-[4/5] w-[86%] max-w-md rounded-sm" />
          ) : (
            <SpotlightPiece auction={auction} artwork={artwork} />
          )}
        </div>
      </div>
    </section>
  );
}
