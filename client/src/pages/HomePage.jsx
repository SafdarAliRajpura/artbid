import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, isCanceled, unwrap } from '@/lib/api';
import { paths } from '@/routes/paths';
import { useAsync } from '@/hooks/useAsync';
import { auctionsApi } from '@/features/auctions/api';
import { artworksApi } from '@/features/artworks/api';
import { artistsApi } from '@/features/artists/api';
import { HomeHero } from '@/features/home/HomeHero';
import { AuctionShowcase } from '@/features/home/AuctionShowcase';
import { FeaturedArtists } from '@/features/home/FeaturedArtists';
import { ArtistSpotlight, pickSpotlight } from '@/features/home/ArtistSpotlight';
import { FreshArtworks } from '@/features/home/FreshArtworks';
import { GalleryWall } from '@/features/home/GalleryWall';
import { HowItWorks } from '@/features/home/HowItWorks';
import { Button, Card, EmptyState, Skeleton, Spinner } from '@/components/ui';

import { HOME_QUERIES, SHOWCASE_SIZE } from '@/features/home/queries';
import { applyCuration, loadSite } from '@/features/site/site';
const FRESH_SIZE = 8;
const WALL_SIZE = 12;

/**
 * A failed section request shouldn't blank the whole page: it resolves to `null` (shown as
 * "nothing here" for that section) while the page tracks whether *everything* failed.
 */
const itemsOrNull = (request) =>
  request
    .then((res) => res.items)
    .catch((error) => {
      if (isCanceled(error)) throw error; // let useAsync ignore aborted (stale) requests
      return null;
    });

function loadAuctions(signal) {
  return Promise.all([
    itemsOrNull(auctionsApi.list(HOME_QUERIES.live, signal)),
    itemsOrNull(auctionsApi.list(HOME_QUERIES.scheduled, signal)),
    itemsOrNull(auctionsApi.list(HOME_QUERIES.ended, signal)),
  ]).then(([live, upcoming, ended]) => ({
    live: live ?? [],
    upcoming: upcoming ?? [],
    ended: ended ?? [],
    failed: live === null && upcoming === null && ended === null,
  }));
}

function ShowcaseSkeleton() {
  return (
    <div className="space-y-8" aria-hidden="true">
      <Skeleton className="h-10 w-72" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="aspect-[4/5] w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/** Shown when the API couldn't be reached at all (e.g. still waking up). */
function OfflineNotice({ onRetry }) {
  return (
    <EmptyState
      title="The gallery is still waking up"
      description="We couldn't load the latest auctions and artworks. This usually takes a few seconds on the first visit."
      action={
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      }
    />
  );
}

function SystemStatus() {
  const [health, setHealth] = useState({ state: 'loading' });

  useEffect(() => {
    let active = true;
    api
      .get('/health')
      .then((res) => active && setHealth({ state: 'ok', data: unwrap(res) }))
      .catch((err) => active && setHealth({ state: 'error', message: err.message }));
    return () => {
      active = false;
    };
  }, []);

  return (
    <Card className="max-w-md p-5 text-sm">
      <div className="flex items-center justify-between">
        <p className="eyebrow text-fg-subtle">Dev · System status</p>
        <Link to={paths.styleguide} className="text-xs text-accent underline-offset-4 hover:underline">
          Styleguide <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="mt-3">
        {health.state === 'loading' && <Spinner size="sm" className="text-accent" />}
        {health.state === 'error' && <p className="text-danger">API unreachable: {health.message}</p>}
        {health.state === 'ok' && (
          <dl className="grid grid-cols-2 gap-y-1.5">
            <dt className="text-fg-muted">API</dt>
            <dd className="text-success">{health.data.status}</dd>
            <dt className="text-fg-muted">Database</dt>
            <dd className="text-success">{health.data.db}</dd>
            <dt className="text-fg-muted">Environment</dt>
            <dd>{health.data.env}</dd>
          </dl>
        )}
      </div>
    </Card>
  );
}

export default function HomePage() {
  const auctions = useAsync(loadAuctions, []);
  // One artworks request feeds both "Fresh in the gallery" and the artist card thumbnails.
  const artworks = useAsync((signal) => itemsOrNull(artworksApi.list(HOME_QUERIES.artworks, signal)), []);
  const artists = useAsync((signal) => itemsOrNull(artistsApi.list(HOME_QUERIES.artists, signal)), []);

  // the admin's picks (featured lot, artist of the week, pinned works); missing ones are fetched
  const site = useAsync(() => loadSite(), []);
  const curation = site.data?.curation;
  const { live = [], upcoming = [], ended = [] } = auctions.data ?? {};
  const loadedArtworks = artworks.data ?? [];
  const allArtists = artists.data ?? [];
  const ready = site.status === 'success' && auctions.status === 'success' && artworks.status === 'success' && artists.status === 'success';
  const extras = useAsync(
    async (signal) => {
      if (!ready || !curation) return {};
      const loadedLots = [...live, ...upcoming];
      const loadedIds = new Set(loadedArtworks.map((w) => w.id));
      const [featuredLot, spotlightArtist, pinned] = await Promise.all([
        curation.featuredAuctionId && !loadedLots.some((a) => a.id === curation.featuredAuctionId)
          ? auctionsApi.get(curation.featuredAuctionId, signal).catch(() => null)
          : null,
        curation.spotlightSlug && !allArtists.some((a) => a.slug === curation.spotlightSlug)
          ? artistsApi.get(curation.spotlightSlug, signal).catch(() => null)
          : null,
        Promise.all(curation.pinnedArtworkIds.filter((id) => !loadedIds.has(id)).map((id) => artworksApi.get(id, signal).catch(() => null))),
      ]);
      return { featured: featuredLot, spotlight: spotlightArtist, pinned: pinned.filter(Boolean) };
    },
    [ready]
  );
  const { featured, spotlight, artworks: allArtworks } = applyCuration({
    curation,
    live,
    upcoming,
    artworks: loadedArtworks,
    artists: allArtists,
    extras: extras.data ?? {},
    fallbackSpotlight: pickSpotlight(allArtists),
  });
  const otherArtists = allArtists.filter((artist) => artist.id !== spotlight?.id).slice(0, 3);
  const showcase = [...live, ...upcoming, ...ended].filter((a) => a.id !== featured?.id).slice(0, SHOWCASE_SIZE);

  // Everything failed (not just "no data yet"): say so and offer a retry instead of a bare page.
  const offline = auctions.status === 'success' && auctions.data.failed && artworks.status === 'success' && artworks.data === null;
  const retry = () => {
    auctions.reload();
    artworks.reload();
    artists.reload();
  };

  return (
    <div className="space-y-20 sm:space-y-28">
      <HomeHero featured={featured} artworks={allArtworks} tickerAuctions={[...live, ...upcoming]} />

      {offline && <OfflineNotice onRetry={retry} />}

      {auctions.status === 'loading' ? <ShowcaseSkeleton /> : <AuctionShowcase items={showcase} />}

      {/* Mounted once loaded so the wall can open centred on the collection. */}
      {artworks.status === 'success' && <GalleryWall artworks={allArtworks.slice(0, WALL_SIZE)} />}

      <hr className="rule-gold" />

      <ArtistSpotlight
        artist={spotlight}
        artworks={allArtworks.filter((work) => work.profile?.id === spotlight?.id)}
        liveAuction={live.find((auction) => auction.profile?.slug === spotlight?.slug) ?? null}
      />

      <FeaturedArtists artists={otherArtists} artworks={allArtworks} />

      <FreshArtworks loading={artworks.status === 'loading'} artworks={allArtworks.slice(0, FRESH_SIZE)} />

      <HowItWorks />

      {import.meta.env.DEV && <SystemStatus />}
    </div>
  );
}
