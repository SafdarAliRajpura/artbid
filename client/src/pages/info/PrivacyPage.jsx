import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { PlainLanguageNote, InfoPage, Section } from './InfoPage';

export default function PrivacyPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Privacy"
      intro="What ArtBid stores about you, why, and who can see it."
      updated="30 November 2026"
    >
      <PlainLanguageNote />

      <Section title="What we store">
        <ul>
          <li><strong>Account:</strong> your name, email address, role (collector or artist) and a securely hashed password. We never store your password itself.</li>
          <li><strong>Activity:</strong> the bids you place, the auctions you win and your notifications.</li>
          <li>
            <strong>Payments:</strong> for each payment, its Razorpay reference, amount, status and method (for example
            UPI or card). Your card number, CVV, UPI PIN and bank login are handled only by Razorpay; ArtBid never sees
            or stores them.
          </li>
          <li><strong>Artists:</strong> your public profile (display name, bio, location, links, avatar and cover image) and the artworks you upload.</li>
        </ul>
      </Section>

      <Section title="Who can see what">
        <ul>
          <li>Artist profiles and artworks are public.</li>
          <li>
            <strong>Bidders are shown by name.</strong> When you bid, the name on your account appears in that auction's
            live feed and bid history, and on the result if you win. Your email address and account ID are never shown
            to other people.
          </li>
          <li>When you win, the artist receives your name and email so they can deliver the artwork, and is told once you've paid.</li>
          <li>
            ArtBid's staff can see account details, bids, payments and contact messages in order to run auctions, handle
            support and keep the site safe. Every change they make to an account, auction, artwork or payment is logged.
          </li>
        </ul>
      </Section>

      <Section title="Cookies">
        <p>
          ArtBid uses a single, essential cookie to keep you signed in. It can't be read by scripts on the page, and
          signing out ends that session on our servers too. There are no advertising or tracking cookies and no
          third-party analytics.
        </p>
      </Section>

      <Section title="Images">
        <p>
          Uploaded images are re-encoded before they're stored, which removes hidden metadata such as camera details
          and GPS location.
        </p>
      </Section>

      <Section title="Where your data lives">
        <ul>
          <li>The website is served by Vercel and the API runs on Render.</li>
          <li>Account and auction data is stored in MongoDB Atlas; artwork images are stored on Cloudinary.</li>
          <li>Payments are processed by Razorpay, which handles your payment details under its own privacy policy.</li>
          <li>Notification emails, when enabled, are sent through an email provider.</li>
        </ul>
      </Section>

      <Section title="Your choices">
        <p>
          You can update your profile at any time. To have your account and its data deleted,{' '}
          <Link to={paths.contact}>contact us</Link>. Payment records may need to be kept for a period required by law.
        </p>
      </Section>
    </InfoPage>
  );
}
