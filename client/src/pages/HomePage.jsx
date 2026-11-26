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
import { FreshArtworks } from '@/features/home/FreshArtworks';
import { GalleryWall } from '@/features/home/GalleryWall';
import { HowItWorks } from '@/features/home/HowItWorks';
import { Card, Spinner } from '@/components/ui';

const SHOWCASE_SIZE = 3;
const FRESH_SIZE = 8;
const WALL_SIZE = 12;

/** A failed section request shouldn't blank the page — treat it as "nothing to show". */
const itemsOrEmpty = (request) =>
  request
    .then((res) => res.items)
    .catch((error) => {
      if (isCanceled(error)) throw error; // let useAsync ignore aborted (stale) requests
      return [];
    });

function loadAuctions(signal) {
  return Promise.all([
    itemsOrEmpty(auctionsApi.list({ status: 'live', sort: 'ending_soon', limit: SHOWCASE_SIZE + 1 }, signal)),
    itemsOrEmpty(auctionsApi.list({ status: 'scheduled', sort: 'starting_soon', limit: SHOWCASE_SIZE + 1 }, signal)),
    itemsOrEmpty(auctionsApi.list({ status: 'ended', sort: 'recently_ended', limit: SHOWCASE_SIZE }, signal)),
  ]).then(([live, upcoming, ended]) => ({ live, upcoming, ended }));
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
          Styleguide →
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
  const artworks = useAsync((signal) => itemsOrEmpty(artworksApi.list({ sort: 'newest', limit: 24 }, signal)), []);
  const artists = useAsync((signal) => itemsOrEmpty(artistsApi.list({ limit: 3 }, signal)), []);

  const { live = [], upcoming = [], ended = [] } = auctions.data ?? {};
  const allArtworks = artworks.data ?? [];

  const featured = live[0] ?? upcoming[0] ?? null;
  const showcase = [...live, ...upcoming, ...ended].filter((a) => a.id !== featured?.id).slice(0, SHOWCASE_SIZE);

  return (
    <div className="space-y-20 sm:space-y-28">
      <HomeHero
        loading={auctions.status === 'loading' || (!featured && artworks.status === 'loading')}
        auction={featured}
        artwork={featured ? null : allArtworks[0]}
      />

      <AuctionShowcase items={showcase} />

      {/* Mounted once loaded so the wall can open centred on the collection. */}
      {artworks.status === 'success' && <GalleryWall artworks={allArtworks.slice(0, WALL_SIZE)} />}

      <hr className="rule-gold" />

      <FeaturedArtists artists={artists.data ?? []} artworks={allArtworks} />

      <FreshArtworks loading={artworks.status === 'loading'} artworks={allArtworks.slice(0, FRESH_SIZE)} />

      <HowItWorks />

      {import.meta.env.DEV && <SystemStatus />}
    </div>
  );
}
