import { useParams } from 'react-router';

export default function PlaceholderPage({ title, part }) {
  const params = useParams();
  const hasParams = Object.keys(params).length > 0;

  return (
    <section className="mx-auto max-w-2xl py-16 text-center motion-safe:animate-fade-up">
      <p className="eyebrow text-accent">Coming in Part {part}</p>
      <h1 className="mt-4 text-display-md">{title}</h1>
      <p className="mt-4 text-fg-muted">This screen is routed and ready, and its content arrives in a later part.</p>
      {hasParams && (
        <pre className="mt-6 inline-block rounded-md border border-line bg-surface-sunken px-4 py-3 text-left text-xs text-fg-muted">
          {JSON.stringify(params, null, 2)}
        </pre>
      )}
    </section>
  );
}
