import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { InfoPage, Section } from './InfoPage';

export default function HowItWorksPage() {
  return (
    <InfoPage
      eyebrow="How it works"
      title="How bidding works on ArtBid"
      metaTitle="How bidding works"
      intro="Clear rules, live prices and a fair finish. Here is exactly what happens from the first look to the final bid."
    >
      <Section title="1. Find a piece">
        <p>
          Browse the <Link to={paths.gallery}>gallery</Link> or the <Link to={paths.auctions}>auctions</Link>. Each
          auction shows its starting price, the current bid, the number of bids and a live countdown.
        </p>
      </Section>

      <Section title="2. Place a bid">
        <ul>
          <li>You need a free collector account to bid. Artist accounts can watch auctions but not bid.</li>
          <li>
            Your bid must be at least the <strong>minimum bid</strong> shown. That's the current price plus the
            artist's minimum raise (or the starting price if nobody has bid yet).
          </li>
          <li>Bids are whole rupee amounts, up to ₹10 crore.</li>
          <li>If you're already the highest bidder, you can't outbid yourself.</li>
          <li>Unusually large bids ask you to confirm first, to catch an extra zero.</li>
        </ul>
      </Section>

      <Section title="3. Follow it live">
        <p>
          Every bid appears instantly for everyone watching. If someone outbids you, you'll see it in the auction room
          and get a notification, with a quick way to bid again.
        </p>
        <p>
          Bidders are shown as a number per auction (for example "Bidder 7F3A"), never by name, and you're shown as
          "You". The same person gets a different number in every auction.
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
    </InfoPage>
  );
}
