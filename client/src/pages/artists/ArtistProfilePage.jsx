import { useCallback, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { usePagedList } from '@/hooks/usePagedList';
import { usePageMeta } from '@/hooks/usePageMeta';
import { artistsApi } from '@/features/artists/api';
import { auctionsApi } from '@/features/auctions/api';
import { AuctionCard } from '@/features/auctions/AuctionCard';
import { ArtworkGrid } from '@/features/artworks/ArtworkGrid';
import { SalonPiece } from '@/features/gallery/SalonPiece';
import { QuickView } from '@/features/gallery/QuickView';
import { AmbientGlow } from '@/components/layout/AmbientGlow';
import { Avatar, Badge, Button, EmptyState, PageLoader, SectionHeading, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { mediumLabel } from '@/lib/media';
import { responsiveImage } from '@/lib/images';
import { LOCALE } from '@/lib/format';

const SOCIAL_LABELS = { website: 'Website', instagram: 'Instagram', behance: 'Behance', x: 'X' };

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** Cover photo, or — if the artist hasn't set one — a blurred mosaic of their own work. */
function StudioBackdrop({ coverUrl, works }) {
  if (coverUrl) {
    return <img {...responsiveImage(coverUrl, { sizes: '100vw' })} alt="" className="absolute inset-0 -z-20 size-full object-cover" />;
  }
  const covers = works.map((w) => w.coverImage ?? w.images?.[0]).filter(Boolean).slice(0, 4);
  if (!covers.length) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20"
        style={{ background: 'radial-gradient(80% 120% at 15% 0%, #85672c 0%, transparent 60%), radial-gradient(70% 100% at 90% 100%, #b87333 0%, transparent 55%), #0b0b0d' }}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 -z-20 grid"
      style={{ gridTemplateColumns: `repeat(${covers.length}, minmax(0, 1fr))` }}
    >
      {covers.map((cover, i) => (
        <img key={i} {...responsiveImage(cover, { width: 400 })} alt="" className="size-full scale-110 object-cover opacity-70 blur-md" />
      ))}
    </div>
  );
}

export default function ArtistProfilePage() {
  const { slug } = useParams();
  const { artistProfile: myProfile } = useAuth();

  const artist = useAsync((signal) => artistsApi.get(slug, signal), [slug]);
  const works = usePagedList((page, signal) => artistsApi.artworks(slug, { page, limit: 12 }, signal), [slug], {
    cacheKey: 'artist-works',
  });
  const artistUserId = artist.data?.user?.id ?? null;
  const auctions = useAsync(
    (signal) =>
      artistUserId
        ? auctionsApi.list({ artist: artistUserId, status: 'live,scheduled', sort: 'ending_soon', limit: 6 }, signal)
        : Promise.resolve({ items: [] }),
    [artistUserId]
  );
  usePageMeta({ title: artist.data?.displayName, description: artist.data?.bio });

  const [quickViewIndex, setQuickViewIndex] = useState(null);
  const indexById = useMemo(() => new Map(works.items.map((item, i) => [item.id, i])), [works.items]);
  const { loadMore, status: worksStatus } = works;
  const loadMoreQuietly = useCallback(() => worksStatus === 'success' && loadMore(), [worksStatus, loadMore]);

  if (artist.status === 'loading') return <PageLoader label="Loading artist" title="Artist" />;

  if (artist.status === 'error') {
    const missing = artist.error.status === 404 || artist.error.status === 400;
    return (
      <EmptyState
        as="h1"
        title={missing ? "We couldn't find this artist" : 'Something went wrong'}
        description={missing ? 'The profile may have moved, or the link is incorrect.' : artist.error.message}
        action={
          missing ? (
            <Button as={Link} to={paths.gallery} variant="outline">
              Browse the gallery
            </Button>
          ) : (
            <Button variant="outline" onClick={artist.reload}>
              Try again
            </Button>
          )
        }
      />
    );
  }

  const a = artist.data;
  const isMe = myProfile?.slug === a.slug;
  const links = Object.entries(a.socialLinks ?? {}).filter(([, url]) => url);
  const memberSince = a.user?.createdAt
    ? new Date(a.user.createdAt).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })
    : null;
  const lead = works.items[0];
  const onTheBlock = auctions.data?.items ?? [];

  return (
    <div className="space-y-16">
      <AmbientGlow image={lead?.coverImage ?? lead?.images?.[0]} />

      {/* the studio door */}
      <header data-theme="night" className="relative isolate overflow-hidden rounded-3xl border border-line bg-canvas text-fg">
        <StudioBackdrop coverUrl={a.coverUrl} works={works.items} />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-canvas via-canvas/80 to-canvas/30" />
        <div className="flex min-h-[22rem] flex-col justify-end gap-6 px-6 pb-8 pt-24 sm:min-h-[26rem] sm:px-10 sm:pb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
            <span className="w-fit shrink-0 rounded-full p-1 shadow-glow" style={{ background: 'linear-gradient(135deg, #e9cf8f, #c9a24d 40%, #85672c)' }}>
              <span className="block rounded-full bg-canvas p-1">
                <Avatar name={a.displayName} src={a.avatarUrl || undefined} size="2xl" />
              </span>
            </span>
            <div>
              <p className="eyebrow text-accent motion-safe:animate-fade-up">The studio of</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <h1 className="text-display-xl leading-none motion-safe:animate-fade-up motion-safe:[animation-delay:80ms]">{a.displayName}</h1>
                {a.isVerified && <Badge tone="accent">✓ Verified</Badge>}
              </div>
              <p className="mt-3 text-fg-muted">
                {[a.location, memberSince && `On ArtBid since ${memberSince}`].filter(Boolean).join(' · ')}
              </p>
              {a.specialties?.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2" aria-label="Specialties">
                  {a.specialties.map((s) => (
                    <li key={s} className="rounded-full border border-line-strong bg-canvas/60 px-3 py-1 text-xs text-fg-muted">
                      {mediumLabel(s)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {isMe && (
            <Button as={Link} to={paths.studioProfile} variant="secondary" className="w-fit shrink-0">
              Edit profile
            </Button>
          )}
        </div>
      </header>

      {/* statement + numbers */}
      <section className="reveal grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <div>
          <p className="eyebrow text-fg-subtle">Artist statement</p>
          {a.bio ? (
            <blockquote className="relative mt-5 border-l-2 border-accent/60 pl-6">
              <span aria-hidden="true" className="absolute -left-1 -top-7 font-display text-8xl leading-none text-accent/25">
                “
              </span>
              <p className="whitespace-pre-line font-display text-3xl italic leading-snug sm:text-4xl">{a.bio}</p>
            </blockquote>
          ) : (
            <p className="mt-4 text-fg-muted">{a.displayName} hasn't written a statement yet.</p>
          )}
        </div>
        <div className="space-y-6">
          <dl className="grid grid-cols-3 divide-x divide-line rounded-2xl border border-line">
            {[
              ['Works', a.stats.artworks],
              ['Sold', a.stats.sold],
              ['Live now', a.stats.liveAuctions],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse p-5 text-center">
                <dt className="eyebrow mt-2 text-fg-subtle">{label}</dt>
                <dd className="font-display text-5xl leading-none">{value}</dd>
              </div>
            ))}
          </dl>
          {links.length > 0 && (
            <div>
              <p className="eyebrow text-fg-subtle">Elsewhere</p>
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line text-sm">
                {links.map(([key, url]) => (
                  <li key={key}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex justify-between gap-3 px-4 py-3 transition-colors hover:bg-hover"
                    >
                      <span className="text-fg-subtle">{SOCIAL_LABELS[key]}</span>
                      <span className="truncate text-accent">{hostOf(url)} ↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* live and upcoming lots */}
      {auctions.status === 'loading' ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : (
        onTheBlock.length > 0 && (
          <section className="reveal space-y-8">
            <SectionHeading eyebrow="On the block now" title={`Bid on ${a.displayName}'s work`} />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {onTheBlock.map((auction) => (
                <AuctionCard key={auction.id} auction={auction} />
              ))}
            </div>
          </section>
        )
      )}

      {/* the portfolio as a salon wall */}
      <section className="space-y-8">
        <SectionHeading eyebrow="Portfolio" title="In the studio" />
        <ArtworkGrid
          list={works}
          maxColumns={3}
          minColumns={2}
          captionRatio={0.4}
          endLabel="That's the whole portfolio"
          renderItem={(artwork) => (
            <SalonPiece key={artwork.id} artwork={artwork} index={indexById.get(artwork.id) ?? 0} onQuickView={setQuickViewIndex} />
          )}
          emptyState={
            <EmptyState
              as="h3"
              title="No works yet"
              description={isMe ? 'Upload your first piece to start building your portfolio.' : 'Check back soon for new pieces.'}
              action={
                isMe && (
                  <Button as={Link} to={paths.studioNewArtwork}>
                    Upload artwork
                  </Button>
                )
              }
            />
          }
        />
      </section>

      <QuickView
        items={works.items}
        index={quickViewIndex}
        onClose={() => setQuickViewIndex(null)}
        onNavigate={setQuickViewIndex}
        hasMore={works.hasMore}
        onLoadMore={loadMoreQuietly}
      />
    </div>
  );
}
