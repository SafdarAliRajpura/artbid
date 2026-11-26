import { cn } from '@/lib/cn';

const sizes = {
  sm: 'size-3.5 border-2',
  md: 'size-5 border-2',
  lg: 'size-8 border-[3px]',
};

export function Spinner({ size = 'md', label = 'Loading', className }) {
  return (
    <span role="status" className={cn('inline-flex', className)}>
      <span
        aria-hidden="true"
        className={cn('animate-spin rounded-full border-current border-r-transparent', sizes[size])}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
