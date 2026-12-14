import { cn } from '@/lib/cn';

/** The rounded search box (filters and toolbars): a hidden label, a magnifier and a pill input. */
export function SearchField({ label, className, inputClassName, ref, ...props }) {
  return (
    <label className={cn('relative block min-w-0', className)}>
      <span className="sr-only">{label}</span>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <circle cx="11" cy="11" r="6.5" />
        <path strokeLinecap="round" d="m16 16 4 4" />
      </svg>
      <input
        ref={ref}
        type="search"
        className={cn(
          'h-10 w-full rounded-full border border-line-strong bg-surface-sunken pl-9 pr-4 text-sm text-fg placeholder:text-fg-subtle',
          'transition-[border-color,box-shadow] duration-200 hover:border-fg-subtle',
          'focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25',
          inputClassName
        )}
        {...props}
      />
    </label>
  );
}
