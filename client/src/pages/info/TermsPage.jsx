import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { DraftNotice, InfoPage, Section } from './InfoPage';

export default function TermsPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Terms of use"
      intro="The ground rules for using ArtBid, in plain language."
      updated="30 November 2026"
    >
      <DraftNotice />

      <Section title="Accounts">
        <ul>
          <li>You need an account to bid or to sell. Keep your password private; you're responsible for activity on your account.</li>
          <li>Collector accounts can bid. Artist accounts can upload work and run auctions, but can't bid.</li>
          <li>One person, one account. Creating extra accounts to bid on your own work (shill bidding) is not allowed.</li>
        </ul>
      </Section>

      <Section title="Bidding">
        <ul>
          <li>A bid is a commitment to buy the artwork at that price if you win.</li>
          <li>
            Bidding rules, including minimum raises and the anti-sniping extension, are explained in{' '}
            <Link to={paths.howItWorks}>how bidding works</Link>.
          </li>
          <li>Bids can't be withdrawn once placed.</li>
        </ul>
      </Section>

      <Section title="Selling">
        <ul>
          <li>Only upload work you created and have the right to sell.</li>
          <li>Describe each piece honestly. Once bidding has started, an artwork's details are locked until the auction ends.</li>
          <li>Artists can cancel an auction only before it opens.</li>
        </ul>
      </Section>

      <Section title="Payments and delivery">
        <ul>
          <li>
            If you win, pay your winning bid within 48 hours on the payment page. Payments are processed by Razorpay;
            ArtBid never sees your card or bank details.
          </li>
          <li>
            The artist delivers the original file digitally after payment, as described in our{' '}
            <Link to={paths.delivery}>delivery policy</Link>.
          </li>
          <li>
            Cancellations and refunds follow our <Link to={paths.refunds}>refunds & cancellations policy</Link>.
          </li>
        </ul>
      </Section>

      <Section title="Content and conduct">
        <ul>
          <li>No unlawful, hateful or infringing content, and no attempts to disrupt or attack the service.</li>
          <li>We may remove content or suspend accounts that break these rules.</li>
        </ul>
      </Section>

      <Section title="Changes">
        <p>We may update these terms as ArtBid grows. The date at the top shows the latest version.</p>
      </Section>
    </InfoPage>
  );
}
