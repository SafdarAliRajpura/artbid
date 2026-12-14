import { cn } from '@/lib/cn';

/**
 * The top of an ordinary page: an optional back link, the gold eyebrow, the h1 (one size for every
 * page; showcase heroes have their own) and a short description, with an action at the side.
 */
export function PageHeader({ back, eyebrow, title, description, action, className, titleClassName, children }) {
  return (
    <header className={cn('flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between', className)}>
      <div className="min-w-0 max-w-3xl">
        {back && <div className="mb-6">{back}</div>}
        {eyebrow && <p className="eyebrow text-accent">{eyebrow}</p>}
        <h1 className={cn('text-display-lg', eyebrow && 'mt-3', titleClassName)}>{title}</h1>
        {description && <p className="mt-3 max-w-xl text-fg-muted">{description}</p>}
        {children}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
