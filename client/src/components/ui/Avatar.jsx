import { cn } from '@/lib/cn';
import { responsiveImage } from '@/lib/images';

const sizes = {
  sm: 'size-7 text-[0.6875rem]',
  md: 'size-8 text-xs',
  lg: 'size-12 text-base',
  xl: 'size-20 text-2xl',
  '2xl': 'size-28 text-4xl',
};

/** Rendered width in CSS px for each size, so the CDN can send a matching image. */
const PIXELS = { sm: 28, md: 32, lg: 48, xl: 80, '2xl': 112 };

export function Avatar({ name = '', src, size = 'md', className }) {
  if (src) {
    return (
      <img
        {...responsiveImage(src, { width: PIXELS[size] ?? 48 })}
        alt=""
        loading="lazy"
        decoding="async"
        className={cn('shrink-0 rounded-full object-cover ring-1 ring-line-strong', sizes[size], className)}
      />
    );
  }

  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '?';

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent ring-1 ring-accent/30',
        sizes[size],
        className
      )}
    >
      {initials}
    </span>
  );
}
