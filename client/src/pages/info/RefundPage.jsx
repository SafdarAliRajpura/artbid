import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { POLICY } from '@/lib/business';
import { PlainLanguageNote, InfoPage, Section } from './InfoPage';

export default function RefundPage() {
  return (
    <InfoPage
      eyebrow="Policies"
      title="Refunds & cancellations"
      intro="When a sale can be cancelled, when you get your money back, and how long it takes."
      updated="30 November 2026"
    >
      <PlainLanguageNote />

      <Section title="Paying for a win">
        <ul>
          <li>Winning an auction is a commitment to buy the artwork at your winning bid.</li>
          <li>
            Please pay within <strong>{POLICY.payWithinHours} hours</strong> of the auction ending, from the payment page linked
            in your win notification or from <Link to={paths.myBids}>My bids</Link>.
          </li>
          <li>
            You pay exactly your winning bid. Payments are processed securely by Razorpay (UPI, cards, netbanking and wallets);
            ArtBid never sees or stores your card or bank details.
          </li>
        </ul>
      </Section>

      <Section title="Cancellations">
        <ul>
          <li>Bids can't be withdrawn once placed, so please bid only what you mean to pay.</li>
          <li>
            If you can't pay for a lot you won, <Link to={paths.contact}>contact us</Link> before the payment window closes. The
            piece may then be offered to the next highest bidder or put up for auction again. Repeatedly leaving wins unpaid can
            lead to your account being suspended.
          </li>
          <li>Artists can cancel an auction only before it opens. Once bidding starts, the sale stands.</li>
          <li>If ArtBid or the artist has to cancel a sale you've already paid for, you get a full refund.</li>
        </ul>
      </Section>

      <Section title="When you get a full refund">
        <ul>
          <li>
            <strong>The artwork isn't delivered</strong> within {POLICY.deliverWithinDays} days of your payment (see our{' '}
            <Link to={paths.delivery}>delivery policy</Link>).
          </li>
          <li>
            <strong>It isn't what was listed:</strong> a different work, a much lower resolution than described, or a file that
            won't open, and the artist can't put it right within {POLICY.fixWithinDays} days of you telling us.
          </li>
          <li>
            <strong>You were charged twice</strong>, or charged for a lot that already shows as paid. Duplicate payments are
            detected and refunded automatically.
          </li>
          <li>
            <strong>The sale is cancelled</strong> by ArtBid, for example because the work breaks our{' '}
            <Link to={paths.terms}>terms</Link>.
          </li>
        </ul>
      </Section>

      <Section title="When refunds aren't available">
        <p>
          Digital originals can be copied the moment they're delivered, so a sale is final once the file has been delivered as
          described. We can't offer refunds for a change of mind after delivery.
        </p>
      </Section>

      <Section title="How to ask for a refund">
        <ul>
          <li>
            <Link to={paths.contact}>Contact us</Link> within {POLICY.refundClaimDays} days of paying, with the artwork's title
            and the payment reference from your receipt.
          </li>
          <li>We reply within {POLICY.replyWithinDays} working days and may ask the artist for their side.</li>
        </ul>
      </Section>

      <Section title="How refunds are paid">
        <ul>
          <li>Refunds go back to the original payment method through Razorpay. We can't refund to a different account.</li>
          <li>
            Once issued, a refund usually reaches you in <strong>{POLICY.refundArrivesDays}</strong>, depending on your bank.
            You'll get a notification on ArtBid when it's processed.
          </li>
          <li>Where both sides agree, part of the amount can be refunded instead of all of it.</li>
        </ul>
      </Section>
    </InfoPage>
  );
}
