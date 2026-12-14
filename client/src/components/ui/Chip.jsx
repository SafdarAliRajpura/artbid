import { cn } from '@/lib/cn';

const SIZES = {
  sm: 'gap-1 px-2.5 py-1 text-xs',
  md: 'gap-1.5 px-4 py-1.5 text-sm pointer-coarse:py-2.5',
};

/**
 * A small pill you choose or toggle: filters, presets, quick amounts, topics. `active` draws it in
 * gold. It renders a button (pass aria-pressed or role="radio" + aria-checked to fit the group it
 * sits in), or anything else via `as`, e.g. a <label> around a visually hidden radio.
 */
export function Chip({ as: Comp = 'button', active = false, size = 'md', className, ...props }) {
  return (
    <Comp
      {...(Comp === 'button' ? { type: 'button' } : null)}
      className={cn(
        'inline-flex shrink-0 cursor-pointer select-none items-center whitespace-nowrap rounded-full border tabular-nums',
        'transition-colors duration-200 disabled:pointer-events-none disabled:opacity-50',
        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40',
        SIZES[size],
        active ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong text-fg-muted hover:border-fg-subtle hover:text-fg',
        className
      )}
      {...props}
    />
  );
}
