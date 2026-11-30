import { Link } from 'react-router';
import { usePageMeta } from '@/hooks/usePageMeta';
import { paths } from '@/routes/paths';
import { FrameJourney } from '@/features/about/FrameJourney';

/** /about — the story of ArtBid, told by zooming through one framed room into the next. */
export default function AboutPage() {
  usePageMeta({
    title: 'About',
    description:
      'ArtBid is a live auction house for original digital art: independent artists run timed auctions, and collectors bid in real time.',
  });

  return (
    <div>
      <header className="mx-auto max-w-3xl pb-12 text-center motion-safe:animate-fade-up">
        <p className="eyebrow text-accent">About ArtBid</p>
        <h1 className="mt-4 text-display-lg text-balance">A live gallery for original digital art</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-fg-muted">
          Independent artists run their own timed auctions. Collectors follow them as they unfold, bid in real time and win the
          moment the clock stops. Step through the frames to see how it all fits together.
        </p>
      </header>

      <FrameJourney />

      <footer className="mx-auto mt-14 max-w-3xl border-t border-line pt-8 text-center text-sm text-fg-muted [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline">
        Want the details? Read <Link to={paths.howItWorks}>how bidding works</Link>, our <Link to={paths.refunds}>refund</Link>{' '}
        and <Link to={paths.delivery}>delivery</Link> policies, or <Link to={paths.contact}>get in touch</Link>.
      </footer>
    </div>
  );
}
