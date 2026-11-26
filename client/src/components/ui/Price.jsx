import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';

const sizes = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-2xl',
  xl: 'text-4xl sm:text-5xl',
};

/**
 * Currency display. Pass a changing `flashKey` (e.g. bid count) to replay
 * the gold flash whenever a new bid lands (used in Part 7).
 */
export function Price({ value, size = 'md', tone = 'default', flashKey, className, ...props }) {
  return (
    <span
      key={flashKey}
      className={cn(
        'inline-block rounded-sm font-sans font-semibold tabular-nums tracking-tight',
        sizes[size],
        tone === 'accent' ? 'text-accent' : 'text-fg',
        flashKey !== undefined && '-mx-1 px-1 motion-safe:animate-bid-flash',
        className
      )}
      {...props}
    >
      {formatPrice(value)}
    </span>
  );
}
