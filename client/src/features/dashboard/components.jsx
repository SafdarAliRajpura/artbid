import { Link } from 'react-router';
import { Card, Skeleton } from '@/components/ui';
import { imageUrl } from '@/lib/images';
import { cn } from '@/lib/cn';

/**
 * Small pieces the member dashboards share: the row of key numbers, a lot's thumbnail, and the
 * "needs attention" list.
 */

const COLUMNS = { 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' };

/** Key numbers. `value` undefined → a skeleton while loading, a dash after an error. */
export function StatGrid({ items, failed = false, columns = 4, className }) {
  return (
    <dl data-reveal-stagger className={cn('grid grid-cols-2 gap-3 sm:gap-4', COLUMNS[columns], className)}>
      {items.map(({ label, value, hint }) => (
        <Card key={label} className="flex flex-col-reverse justify-end p-4 sm:p-5">
          <dt className="mt-2">
            <span className="eyebrow block text-fg-subtle">{label}</span>
            {hint && <span className="mt-1 block text-xs text-fg-subtle">{hint}</span>}
          </dt>
          <dd className="font-display text-3xl leading-none tabular-nums lining-nums sm:text-4xl">
            {value ?? (failed ? <span className="text-fg-subtle">—</span> : <Skeleton className="h-9 w-14" />)}
          </dd>
        </Card>
      ))}
    </dl>
  );
}

/** A square thumbnail of a lot's artwork (or a quiet placeholder for a hidden one). */
export function Thumb({ image, className }) {
  return image ? (
    <img
      src={imageUrl(image, 160)}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn('size-14 shrink-0 rounded-lg object-cover ring-1 ring-line', className)}
      style={image.color ? { backgroundColor: image.color } : undefined}
    />
  ) : (
    <span aria-hidden="true" className={cn('size-14 shrink-0 rounded-lg bg-hover ring-1 ring-line', className)} />
  );
}

const TONES = {
  accent: 'border-l-accent',
  danger: 'border-l-danger',
  warning: 'border-l-warning',
  neutral: 'border-l-line-strong',
};

/**
 * One thing that needs the member now: a thumbnail, what it is, why it matters, and the one
 * action that deals with it. The coloured edge says how pressing it is; the words say why.
 */
export function AttentionItem({ image, title, detail, tone = 'accent', action }) {
  return (
    <li className={cn('flex items-center gap-4 rounded-xl border border-line border-l-4 bg-surface p-3 sm:p-4', TONES[tone])}>
      {image !== undefined && <Thumb image={image} />}
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-fg" title={typeof title === 'string' ? title : undefined}>
          {title}
        </p>
        <p className="mt-0.5 text-sm text-fg-muted">{detail}</p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </li>
  );
}

/** The needs-attention list, or a calm "all clear" line when there's nothing to do. */
export function AttentionList({ status, children, clear }) {
  const items = [children].flat(Infinity).filter(Boolean);
  if (status === 'loading') {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    );
  }
  if (!items.length) {
    return (
      <p className="flex items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-5 text-sm text-fg-muted">
        <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-success" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="10" cy="10" r="7.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m6.8 10.2 2.2 2.2 4.2-4.6" />
        </svg>
        {clear}
      </p>
    );
  }
  return <ul className="space-y-3">{items}</ul>;
}

/** A row in a dashboard list: thumbnail, title (a link), meta line, and a trailing slot. */
export function LotRow({ to, image, title, meta, aside, children }) {
  return (
    <li className="flex flex-wrap items-center gap-4 py-4 sm:flex-nowrap">
      <Thumb image={image} />
      <div className="min-w-0 flex-1">
        {to ? (
          <Link to={to} className="block truncate font-medium text-fg hover:text-accent" title={title}>
            {title}
          </Link>
        ) : (
          <p className="truncate font-medium text-fg" title={title}>
            {title}
          </p>
        )}
        {meta && <p className="mt-0.5 text-sm text-fg-muted">{meta}</p>}
        {children}
      </div>
      {aside && <div className="flex shrink-0 items-center gap-3 sm:text-right">{aside}</div>}
    </li>
  );
}
