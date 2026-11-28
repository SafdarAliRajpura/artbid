import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Journey } from '@/features/journey/Journey';
import { Section } from './InfoPage';

const INTRO = 'Clear rules, live prices and a fair finish. Here is exactly what happens from the first look to the final bid.';

export default function HowItWorksPage() {
  usePageMeta({ title: 'How bidding works', description: INTRO });

  return (
    <div className="space-y-16">
      <header className="mx-auto max-w-3xl text-center">
        <p className="eyebrow text-accent">How it works</p>
        <h1 className="mt-4 text-display-lg">How bidding works on ArtBid</h1>
        <p className="mt-5 text-lg text-fg-muted">{INTRO}</p>
      </header>

      <Journey />

      <article className="mx-auto max-w-3xl border-t border-line pt-14">
        <p className="eyebrow text-accent">The rules in full</p>
        <div className="info-prose mt-8">
          <Section title="1. Find a piece">
            <p>
              Browse the <Link to={paths.gallery}>gallery</Link> or the <Link to={paths.auctions}>auctions</Link>. Each auction
              shows its starting price, the current bid, the number of bids and a live countdown.
            </p>
          </Section>

          <Section title="2. Place a bid">
            <ul>
              <li>You need a free collector account to bid. Artist accounts can watch auctions but not bid.</li>
              <li>
                Your bid must be at least the <strong>minimum bid</strong> shown. That's the current price plus the artist's
                minimum raise (or the starting price if nobody has bid yet).
              </li>
              <li>Bids are whole rupee amounts, up to ₹10 crore.</li>
              <li>If you're already the highest bidder, you can't outbid yourself.</li>
              <li>Unusually large bids ask you to confirm first, to catch an extra zero.</li>
            </ul>
          </Section>

          <Section title="3. Follow it live">
            <p>
              Every bid appears instantly for everyone watching. If someone outbids you, you'll see it in the auction room and get
              a notification, with a quick way to bid again.
            </p>
            <p>
              Every bid shows the bidder's name, so you always know who you're bidding against; your own bids show as "You". Email
              addresses are never shown.
            </p>
          </Section>

          <Section title="4. A fair finish (anti-sniping)">
            <p>
              A bid in the <strong>final minute</strong> extends the auction to one minute after that bid. Nobody can win by
              bidding in the last second before others can react, so the countdown may jump back.
            </p>
          </Section>

          <Section title="5. Winning">
            <p>
              When the clock reaches zero, the highest bid wins. The winner and the artist are notified right away, and the
              artwork is marked as sold.
            </p>
          </Section>

          <Section title="If two people bid at the same moment">
            <p>
              The auction engine accepts bids one at a time and checks each against the latest price on the server, so two
              identical bids can never both win. If someone beat you to it, you'll see why and the form updates to the new
              minimum.
            </p>
          </Section>
        </div>
        <footer className="mt-14 border-t border-line pt-8 text-sm text-fg-muted">
          Ready to look around?{' '}
          <Link to={paths.auctions} className="text-accent underline-offset-4 hover:underline">
            See live auctions
          </Link>{' '}
          or{' '}
          <Link to={paths.gallery} className="text-accent underline-offset-4 hover:underline">
            enter the gallery
          </Link>
          .
        </footer>
      </article>
    </div>
  );
}
