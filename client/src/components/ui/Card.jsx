import { cn } from '@/lib/cn';

export function Card({ as: Comp = 'div', interactive = false, className, ...props }) {
  return (
    <Comp
      className={cn(
        'rounded-xl border border-line bg-surface shadow-card',
        interactive &&
          'transition-[transform,border-color,box-shadow] duration-300 ease-gallery hover:-translate-y-1 hover:border-line-strong hover:shadow-frame',
        className
      )}
      {...props}
    />
  );
}
