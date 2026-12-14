import { Link } from 'react-router';
import { usePageMeta } from '@/hooks/usePageMeta';
import { paths } from '@/routes/paths';

/** Shared layout for the editorial / trust pages (About, How it works, Terms, Privacy, policies, Contact). */
export function InfoPage({ eyebrow, title, metaTitle, intro, description, updated, children }) {
  usePageMeta({ title: metaTitle ?? title, description: description ?? intro });

  return (
    <article className="mx-auto max-w-3xl">
      <header className="border-b border-line pb-10">
        <p className="eyebrow text-accent">{eyebrow}</p>
        <h1 className="mt-4 text-display-lg">{title}</h1>
        {intro && <p className="mt-5 text-lg text-fg-muted">{intro}</p>}
        {updated && <p className="mt-4 text-xs text-fg-subtle">Last updated {updated}</p>}
      </header>
      <div className="info-prose mt-10">{children}</div>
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
  );
}

export function Section({ title, children }) {
  return (
    <section data-reveal className="mt-10 first:mt-0">
      <h2 className="text-display-sm">{title}</h2>
      <div className="mt-3 space-y-4 text-fg-muted [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline [&_li]:mt-2 [&_strong]:text-fg [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

/** Opens the policy pages: they are written as plain-language explanations, with a way to ask about anything else. */
export function PlainLanguageNote() {
  return (
    <p className="mb-10 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-fg-muted">
      <strong className="text-fg">In plain language.</strong> This page explains how ArtBid works, without the
      fine-print jargon. If something isn&apos;t covered here,{' '}
      <Link to={paths.contact} className="text-accent underline-offset-4 hover:underline">
        contact us
      </Link>
      .
    </p>
  );
}
