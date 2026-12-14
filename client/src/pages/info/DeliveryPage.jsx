import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { POLICY } from '@/lib/business';
import { PlainLanguageNote, InfoPage, Section } from './InfoPage';

export default function DeliveryPage() {
  return (
    <InfoPage
      eyebrow="Policies"
      title="Delivery"
      intro="ArtBid sells digital originals. Here's what you receive, how, and how quickly."
      updated="30 November 2026"
    >
      <PlainLanguageNote />

      <Section title="What you receive">
        <ul>
          <li>
            The original digital file of the artwork you won, in the format and resolution described on its artwork page, plus
            anything else the listing promises.
          </li>
          <li>
            <strong>Nothing physical is shipped</strong>, so there are no shipping charges, customs fees or delivery addresses
            involved.
          </li>
        </ul>
      </Section>

      <Section title="When it arrives">
        <ul>
          <li>The artist is told the moment your payment is confirmed.</li>
          <li>
            They deliver the file within <strong>{POLICY.deliverWithinDays} days</strong> of your payment, and usually much
            sooner.
          </li>
        </ul>
      </Section>

      <Section title="How it's delivered">
        <ul>
          <li>
            By email to the address on your ArtBid account, as an attachment or a secure download link. Please keep your email
            address up to date and check your spam folder.
          </li>
          <li>Download links can expire, so save the file somewhere safe once it arrives.</li>
        </ul>
      </Section>

      <Section title="If it doesn't arrive, or isn't right">
        <ul>
          <li>
            <Link to={paths.contact}>Contact us</Link> with the artwork's title and the payment reference from your receipt. We'll
            chase the artist for you.
          </li>
          <li>
            If the file isn't delivered within {POLICY.deliverWithinDays} days, or isn't what was listed and can't be put right,
            you get a full refund (see <Link to={paths.refunds}>refunds & cancellations</Link>).
          </li>
        </ul>
      </Section>

      <Section title="What you can do with it">
        <ul>
          <li>The original is yours to keep, display and enjoy.</li>
          <li>
            The artist keeps the copyright unless the listing says otherwise, so please ask them before printing it for sale or
            using it commercially.
          </li>
        </ul>
      </Section>

      <Section title="For artists">
        <ul>
          <li>
            Deliver the original within {POLICY.deliverWithinDays} days of the collector's payment, by email to the collector.
          </li>
          <li>Keep a record of the delivery (the email you sent is enough) in case of questions.</li>
          <li>Your payout for the sale is released once the collector has received the file.</li>
        </ul>
      </Section>
    </InfoPage>
  );
}
