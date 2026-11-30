import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useAuth } from '@/hooks/useAuth';
import { paths } from '@/routes/paths';
import { Alert, Button, Input, Textarea } from '@/components/ui';
import { POLICY, PROJECT, contact, hasContact, telHref } from '@/lib/business';
import { toFieldErrors } from '@/lib/errors';
import { contactApi } from '@/features/contact/api';
import { MESSAGE_MAX, TOPICS, prefillFromQuery, validateContact } from '@/features/contact/contactForm';
import { cn } from '@/lib/cn';

const STEPS = [
  { title: 'We read every message', text: 'It lands straight in our inbox, not a ticket queue.' },
  { title: 'You get a copy', text: "We'll email you a copy of what you sent, so you know it arrived." },
  { title: 'We reply by email', text: `Usually within ${POLICY.replyWithinDays} working days, to the address you give us.` },
];

function SentSeal() {
  return (
    <span
      aria-hidden="true"
      className="grid size-16 place-items-center rounded-full bg-success/15 text-success ring-1 ring-success/40 motion-safe:animate-scale-in"
    >
      <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.5 4.5L19 7" />
      </svg>
    </span>
  );
}

function ContactForm() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [openedAt] = useState(() => Date.now());
  const [form, setForm] = useState(() => ({
    name: user?.name ?? '',
    email: user?.email ?? '',
    message: '',
    website: '', // hidden from people; bots fill it in
    ...prefillFromQuery(searchParams),
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState('');

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    const clientErrors = validateContact(form);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }
    setSending(true);
    try {
      await contactApi.send({ ...form, openedAt });
      setSentTo(form.email.trim());
    } catch (err) {
      const fieldErrors = toFieldErrors(err);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) setFormError(err.message || "We couldn't send your message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (sentTo) {
    return (
      <div className="flex flex-col items-center px-2 py-10 text-center motion-safe:animate-fade-up" role="status">
        <SentSeal />
        <h2 className="mt-5 font-display text-display-sm">Message sent</h2>
        <p className="mt-2 max-w-sm text-fg-muted">
          Thanks, {form.name.trim().split(' ')[0]}. We've emailed a copy to <span className="text-fg">{sentTo}</span> and will
          reply within {POLICY.replyWithinDays} working days.
        </p>
        <Button
          variant="secondary"
          className="mt-6"
          onClick={() => {
            setSentTo('');
            setForm((current) => ({ ...current, message: '', reference: '' }));
          }}
        >
          Send another message
        </Button>
      </div>
    );
  }

  const length = form.message.trim().length;
  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && <Alert>{formError}</Alert>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Your name" required autoComplete="name" value={form.name} onChange={update('name')} error={errors.name} />
        <Input
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={form.email}
          onChange={update('email')}
          error={errors.email}
          hint="We'll reply here."
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-fg">
          What's it about?
          <span className="ml-0.5 text-accent" aria-hidden="true">
            *
          </span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {TOPICS.map((topic) => (
            <label
              key={topic.value}
              className={cn(
                'cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40',
                form.topic === topic.value
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line-strong text-fg-muted hover:border-fg-subtle hover:text-fg'
              )}
            >
              <input
                type="radio"
                name="topic"
                value={topic.value}
                checked={form.topic === topic.value}
                onChange={update('topic')}
                className="sr-only"
              />
              {topic.label}
            </label>
          ))}
        </div>
        {errors.topic && <p className="mt-1.5 text-xs text-danger">{errors.topic}</p>}
      </fieldset>

      <Input
        label="Reference"
        value={form.reference}
        onChange={update('reference')}
        error={errors.reference}
        placeholder="Optional: an auction link or a payment ID (pay_…)"
        maxLength={200}
      />

      <div>
        <Textarea
          label="Message"
          required
          rows={6}
          value={form.message}
          onChange={update('message')}
          error={errors.message}
          maxLength={MESSAGE_MAX}
          placeholder="Tell us what happened and what you'd like us to do."
        />
        <p className={cn('mt-1 text-right text-xs tabular-nums', length > MESSAGE_MAX * 0.9 ? 'text-warning' : 'text-fg-subtle')}>
          {length} / {MESSAGE_MAX}
        </p>
      </div>

      {/* spam trap: invisible to people and screen readers, irresistible to bots */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={update('website')} />
        </label>
      </div>

      <Button type="submit" size="lg" fullWidth loading={sending}>
        {sending ? 'Sending…' : 'Send message'}
      </Button>
      <p className="text-center text-xs text-fg-subtle">
        Never include your password, card number, CVV, UPI PIN or OTP. We will never ask for them.
      </p>
    </form>
  );
}

/** /contact — a form that emails the ArtBid inbox, with what happens next beside it. */
export default function ContactPage() {
  usePageMeta({
    title: 'Contact us',
    description: 'Questions about a bid, a payment or a delivery? Send us a message and we will reply by email.',
  });

  return (
    <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
      <div className="lg:pt-6">
        <p className="eyebrow text-accent">Help</p>
        <h1 className="mt-4 text-display-lg">Contact us</h1>
        <p className="mt-5 text-lg text-fg-muted">
          Questions about a bid, a payment or a delivery? Found a bug? Send us a message and a real person will reply.
        </p>

        <ol data-reveal-stagger className="mt-9 space-y-5">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-accent/40 font-display text-accent">
                {i + 1}
              </span>
              <span>
                <span className="block font-medium text-fg">{step.title}</span>
                <span className="block text-sm text-fg-muted">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>

        {hasContact && (
          <p className="mt-8 text-sm text-fg-muted [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline">
            Or reach us directly: {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
            {contact.email && contact.phone && ' · '}
            {contact.phone && <a href={telHref(contact.phone)}>{contact.phone}</a>}
          </p>
        )}

        <div className="mt-8 border-t border-line pt-6 text-sm text-fg-muted [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline">
          <p>
            Quick answers: <Link to={paths.howItWorks}>how bidding works</Link>, <Link to={paths.refunds}>refunds</Link> and{' '}
            <Link to={paths.delivery}>delivery</Link>.
          </p>
          <p className="mt-3 text-xs text-fg-subtle">
            ArtBid is a {PROJECT.programme} portfolio project: payments run in Razorpay test mode, so no real money changes hands.{' '}
            <a href={PROJECT.github} target="_blank" rel="noopener noreferrer">
              The creator on GitHub
            </a>
            .
          </p>
        </div>
      </div>

      <div className="relative rounded-3xl border border-line bg-surface p-6 shadow-frame sm:p-9">
        <ContactForm />
      </div>
    </div>
  );
}
