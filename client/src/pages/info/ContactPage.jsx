import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { POLICY, contact, hasContact, telHref } from '@/lib/business';
import { InfoPage, Section } from './InfoPage';

const ICONS = {
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  phone: 'M6.6 3.8l2.7-.6 1.6 4-2 1.4a11 11 0 005.5 5.5l1.4-2 4 1.6-.6 2.7a2 2 0 01-2 1.6A15.6 15.6 0 015 5.8a2 2 0 011.6-2z',
  pin: 'M12 21s-6.5-5.4-6.5-11a6.5 6.5 0 0113 0c0 5.6-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
};

function ContactCard({ icon, label, children }) {
  return (
    <div className="flex gap-4 rounded-2xl border border-line bg-surface p-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent ring-1 ring-accent/30">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d={ICONS[icon]} />
        </svg>
      </span>
      <div className="min-w-0">
        <p className="eyebrow text-fg-subtle">{label}</p>
        <div className="mt-1.5 break-words text-fg">{children}</div>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <InfoPage
      eyebrow="Help"
      title="Contact us"
      intro="Questions about a bid, a payment or a delivery? Write to us and a real person will help."
    >
      {hasContact ? (
        <div data-reveal-stagger className="grid gap-4 sm:grid-cols-2">
          {contact.email && (
            <ContactCard icon="mail" label="Email">
              <a href={`mailto:${contact.email}`} className="text-accent underline-offset-4 hover:underline">
                {contact.email}
              </a>
            </ContactCard>
          )}
          {contact.phone && (
            <ContactCard icon="phone" label="Phone">
              <a href={telHref(contact.phone)} className="text-accent underline-offset-4 hover:underline">
                {contact.phone}
              </a>
            </ContactCard>
          )}
          {contact.address.length > 0 && (
            <ContactCard icon="pin" label="Address">
              <address className="not-italic">
                {contact.name}
                {contact.address.map((line) => (
                  <span key={line} className="block text-fg-muted">
                    {line}
                  </span>
                ))}
              </address>
            </ContactCard>
          )}
          <ContactCard icon="clock" label="Support hours">
            {contact.hours}
            <span className="block text-sm text-fg-muted">We reply within {POLICY.replyWithinDays} working days.</span>
          </ContactCard>
        </div>
      ) : (
        <div className="rounded-2xl border border-warning/40 bg-warning/10 px-5 py-4 text-sm text-fg">
          <strong>Contact details are being set up.</strong> They'll appear here shortly.
          {import.meta.env.DEV && (
            <span className="mt-2 block text-fg-muted">
              Developers: set VITE_CONTACT_EMAIL, VITE_CONTACT_PHONE and VITE_CONTACT_ADDRESS (lines separated by "|") in
              client/.env, and in Vercel for the live site.
            </span>
          )}
        </div>
      )}

      <div className="mt-10">
        <Section title="To help us help you quickly">
          <ul>
            <li>Write from the email address on your ArtBid account.</li>
            <li>Mention the artwork's title, and for payments the reference from your receipt (it starts with "pay_").</li>
            <li>Never send us your password, card number, CVV, UPI PIN or OTP. We will never ask for them.</li>
          </ul>
        </Section>

        <Section title="Answers to common questions">
          <ul>
            <li>
              <Link to={paths.howItWorks}>How bidding works</Link>: minimum raises, the closing extension and winning.
            </li>
            <li>
              <Link to={paths.refunds}>Refunds & cancellations</Link>: when you get your money back and how long it takes.
            </li>
            <li>
              <Link to={paths.delivery}>Delivery</Link>: how and when the artwork reaches you.
            </li>
            <li>
              <Link to={paths.terms}>Terms of use</Link> and <Link to={paths.privacy}>privacy</Link>.
            </li>
          </ul>
        </Section>
      </div>
    </InfoPage>
  );
}
