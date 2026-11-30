import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { POLICY, PROJECT, contact, hasContact, telHref } from '@/lib/business';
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

const SHOWCASE_POINTS = [
  {
    title: 'Test payments only',
    text: 'Checkout runs in Razorpay test mode, so no real money ever changes hands. Try it with netbanking and pick "Success" on the test bank page.',
  },
  {
    title: 'Sample artists and bids',
    text: 'Most artists, artworks and bids are demo data, there to show how a live auction house works end to end.',
  },
  {
    title: `A ${PROJECT.programme} internship project`,
    text: 'Designed and built as a full-stack showcase: React, Node, MongoDB, live bidding over WebSockets, 3D galleries and payments.',
  },
];

/** Shown instead of support contacts while ArtBid is a showcase (no VITE_CONTACT_* set). */
function ShowcaseNote() {
  return (
    <div
      data-theme="night"
      className="relative isolate overflow-hidden rounded-3xl border border-line bg-canvas p-6 text-fg sm:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_90%_at_100%_0%,rgb(201_162_77/0.16),transparent_70%)]"
      />
      <p className="eyebrow text-accent">A portfolio project</p>
      <ul data-reveal-stagger className="mt-5 grid gap-5 sm:grid-cols-3">
        {SHOWCASE_POINTS.map((point) => (
          <li key={point.title}>
            <p className="font-display text-xl leading-snug text-fg">{point.title}</p>
            <p className="mt-1.5 text-sm text-fg-muted">{point.text}</p>
          </li>
        ))}
      </ul>
      <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <a
          href={PROJECT.github}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-5 text-sm font-medium text-accent-fg transition-[background-color,box-shadow] duration-200 hover:bg-accent-hover hover:shadow-glow"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
            <path d="M12 2a10 10 0 00-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.1-1.47-1.1-1.47-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 015 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0012 2z" />
          </svg>
          Reach the creator on GitHub
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <span className="text-sm text-fg-muted">@{PROJECT.creator}</span>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <InfoPage
      eyebrow="Help"
      title="Contact us"
      intro={
        hasContact
          ? 'Questions about a bid, a payment or a delivery? Write to us and a real person will help.'
          : 'ArtBid is a portfolio project, so there is no support desk. Here is what that means, and how to reach the person who built it.'
      }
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
        <ShowcaseNote />
      )}

      <div className="mt-10">
        {hasContact && (
          <Section title="To help us help you quickly">
            <ul>
              <li>Write from the email address on your ArtBid account.</li>
              <li>Mention the artwork's title, and for payments the reference from your receipt (it starts with "pay_").</li>
              <li>Never send us your password, card number, CVV, UPI PIN or OTP. We will never ask for them.</li>
            </ul>
          </Section>
        )}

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
