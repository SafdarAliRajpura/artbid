import { Link } from 'react-router';
import { Button, Card, SectionHeading } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { ROLES } from '@/lib/roles';
import { paths } from '@/routes/paths';

const journeys = [
  {
    audience: 'For collectors',
    steps: [
      { title: 'Discover', text: 'Browse original work from independent artists and follow the pieces you love.' },
      { title: 'Bid live', text: 'Watch the countdown, see every bid as it lands and get alerted the moment you are outbid.' },
      { title: 'Win', text: 'When the clock hits zero the highest bid wins instantly — no waiting, no guesswork.' },
    ],
  },
  {
    audience: 'For artists',
    steps: [
      { title: 'Upload', text: 'Add your artwork in minutes. Images are optimised automatically for a crisp gallery view.' },
      { title: 'Schedule', text: 'Set a starting price and a start and end time — run it now or open it later.' },
      { title: 'Sell', text: 'Collectors compete in real time, and late bids extend the clock so every piece gets a fair finish.' },
    ],
  },
];

function ArtistCallToAction() {
  const { user } = useAuth();
  if (user?.role === ROLES.BIDDER) return null;

  const isArtist = user?.role === ROLES.ARTIST;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-accent-soft via-surface to-surface p-8 sm:p-12">
      <div aria-hidden="true" className="absolute -right-24 -top-24 size-72 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <p className="eyebrow text-accent">{isArtist ? 'Your studio' : 'Are you an artist?'}</p>
          <h2 className="mt-3 text-display-md">
            {isArtist ? 'Ready for your next auction?' : 'Put your work in front of collectors.'}
          </h2>
          <p className="mt-3 text-fg-muted">
            {isArtist
              ? 'Upload a new piece or schedule an auction from your studio dashboard.'
              : 'Create a free artist account, build your profile and run your first timed auction today.'}
          </p>
        </div>
        <Button
          as={Link}
          to={isArtist ? paths.studio : `${paths.register}?role=${ROLES.ARTIST}`}
          size="lg"
          className="shrink-0"
        >
          {isArtist ? 'Open your studio' : 'Start selling'}
        </Button>
      </div>
    </div>
  );
}

export function HowItWorks() {
  return (
    <section className="reveal space-y-10">
      <SectionHeading eyebrow="How it works" title="From first look to final bid" align="center" />
      <div className="grid gap-6 md:grid-cols-2">
        {journeys.map((journey) => (
          <Card key={journey.audience} className="p-6 sm:p-8">
            <p className="eyebrow text-accent">{journey.audience}</p>
            <ol className="mt-6 space-y-6">
              {journey.steps.map((step, index) => (
                <li key={step.title} className="flex gap-5">
                  <span className="font-display text-4xl italic leading-none text-accent">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="text-display-sm">{step.title}</h3>
                    <p className="mt-1 text-fg-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        ))}
      </div>
      <ArtistCallToAction />
    </section>
  );
}
