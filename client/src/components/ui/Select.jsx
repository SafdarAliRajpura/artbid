import { useId } from 'react';
import { cn } from '@/lib/cn';

export function Select({ id, label, error, required, className, children, ...props }) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-medium text-fg">
          {label}
          {required && (
            <span className="ml-0.5 text-accent" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${selectId}-error` : undefined}
          className={cn(
            'h-11 w-full appearance-none rounded-md border bg-surface-sunken pl-3.5 pr-10 text-sm text-fg transition-[border-color,box-shadow] duration-200 focus:outline-none focus-visible:outline-none focus:ring-2',
            error
              ? 'border-danger/70 focus:border-danger focus:ring-danger/25'
              : 'border-line-strong hover:border-fg-subtle focus:border-accent focus:ring-accent/25',
            className
          )}
          {...props}
        >
          {children}
        </select>
        <svg
          viewBox="0 0 20 20"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
        </svg>
      </div>
      {error && (
        <p id={`${selectId}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
