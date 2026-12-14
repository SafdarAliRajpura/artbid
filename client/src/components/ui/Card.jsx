import { cn } from '@/lib/cn';

/* One radius-and-padding scale for every card: sm (rows, side panels), md (content cards),
   lg (feature panels). `bleed` keeps the radius but drops the padding, for cards whose image,
   table or list runs to the edge. Without `size` the caller pads it and it keeps the small
   radius, which is how the older cards use it. */
const RADIUS = { sm: 'rounded-xl', md: 'rounded-2xl', lg: 'rounded-3xl' };
const PADDING = { sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-10' };

export function Card({ as: Comp = 'div', size, bleed = false, flat = false, interactive = false, className, ...props }) {
  return (
    <Comp
      className={cn(
        'border border-line bg-surface',
        size ? RADIUS[size] : 'rounded-xl',
        size && !bleed && PADDING[size],
        !flat && 'shadow-card',
        interactive &&
          'transition-[transform,border-color,box-shadow] duration-300 ease-gallery hover:-translate-y-1 hover:border-line-strong hover:shadow-frame',
        className
      )}
      {...props}
    />
  );
}
