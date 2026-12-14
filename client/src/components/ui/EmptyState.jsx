import { cn } from '@/lib/cn';

/**
 * Its heading is an h2 (it usually sits straight under the page's h1). `as="h1"` when the empty
 * state IS the page (e.g. "This auction doesn't exist"), `as="h3"` inside an h2 section.
 */
export function EmptyState({ title, description, action, className, as: Heading = 'h2' }) {
  return (
    <div className={cn('rounded-xl border border-dashed border-line-strong px-6 py-16 text-center', className)}>
      <svg viewBox="0 0 48 48" className="mx-auto size-12 text-accent" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
        <rect x="6" y="6" width="36" height="36" rx="1" />
        <rect x="12" y="12" width="24" height="24" rx="0.5" strokeDasharray="3 3" />
      </svg>
      <Heading className="mt-4 text-display-sm">{title}</Heading>
      {description && <p className="mx-auto mt-2 max-w-md text-fg-muted">{description}</p>}
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}
