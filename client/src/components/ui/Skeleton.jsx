import { cn } from '@/lib/cn';

export function Skeleton({ className, ...props }) {
  return <div aria-hidden="true" className={cn('skeleton', className)} {...props} />;
}
