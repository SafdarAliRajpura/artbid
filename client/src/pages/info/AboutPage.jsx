import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { InfoPage, Section } from './InfoPage';

export default function AboutPage() {
  return (
    <InfoPage
      eyebrow="About ArtBid"
      title="A live gallery for original digital art"
      metaTitle="About"
      intro="ArtBid lets independent artists run their own timed auctions, and lets collectors follow them as they unfold, bid in real time and win the moment the clock stops."
    >
      <Section title="Why we built it">
        <p>
          Digital artists usually sell through fixed-price shops or slow marketplaces. Auctions bring back what makes
          buying art exciting: the anticipation, the competition and the sense that a piece found the person who wanted
          it most.
        </p>
      </Section>

      <Section title="For collectors">
        <ul>
          <li>Every piece is original work, uploaded by the artist who made it.</li>
          <li>Prices, bids and countdowns update live. No refreshing.</li>
          <li>Your identity stays private: other people only see you as a bidder number in each auction.</li>
          <li>
            You'll be alerted the moment you're outbid. See <Link to={paths.howItWorks}>how bidding works</Link>.
          </li>
        </ul>
      </Section>

      <Section title="For artists">
        <ul>
          <li>Build a profile, upload work (images are optimised automatically) and schedule auctions in minutes.</li>
          <li>Set your own starting price, minimum raise and auction length.</li>
          <li>Late bids extend the clock, so every piece gets a fair finish.</li>
          <li>
            <Link to={`${paths.register}?role=artist`}>Create an artist account</Link> to get started.
          </li>
        </ul>
      </Section>

      <Section title="Who's behind it">
        <p>
          ArtBid was designed and built as an internship project at Brainy Beam: a full MERN application with live
          bidding over WebSockets, a race-safe auction engine and an exhibition-style gallery.
        </p>
      </Section>
    </InfoPage>
  );
}
