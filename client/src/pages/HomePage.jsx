import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, unwrap } from '@/lib/api';
import { paths } from '@/routes/paths';
import { useAsync } from '@/hooks/useAsync';
import { auctionsApi } from '@/features/auctions/api';
import { AuctionCard } from '@/features/auctions/AuctionCard';
import { Button, Card, SectionHeading, Spinner } from '@/components/ui';

const pillars = [
  { n: '01', title: 'Curated artists', text: 'Every piece is original work, shown in a gallery built to let the art breathe.' },
  { n: '02', title: 'Timed auctions', text: 'Clear start and end times, live countdowns and a transparent bid history.' },
  { n: '03', title: 'Instant results', text: 'The moment the clock hits zero, the winner is decided. No waiting, no guesswork.' },
];

function LiveNow() {
  const live = useAsync((signal) => auctionsApi.list({ status: 'live', sort: 'ending_soon', limit: 3 }, signal), []);
  const items = live.data?.items ?? [];
  if (live.status !== 'success' || !items.length) return null;

  return (
    <section className="space-y-8">
      <SectionHeading
        eyebrow="Happening now"
        title="Live auctions"
        action={
          <Button as={Link} to={paths.auctions} variant="ghost">
            See all →
          </Button>
        }
      />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((auction) => (
          <AuctionCard key={auction.id} auction={auction} />
        ))}
      </div>
    </section>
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
  return (
    <div className="space-y-20 sm:space-y-28">
      <section className="pt-4 sm:pt-12">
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
      </section>

      <LiveNow />

      <hr className="rule-gold" />

      <section className="grid gap-10 md:grid-cols-3 md:gap-8">
        {pillars.map((pillar) => (
          <div key={pillar.n}>
            <p className="font-display text-4xl italic text-accent">{pillar.n}</p>
            <h2 className="mt-3 text-display-sm">{pillar.title}</h2>
            <p className="mt-2 text-fg-muted">{pillar.text}</p>
          </div>
        ))}
      </section>

      {import.meta.env.DEV && <SystemStatus />}
    </div>
  );
}
