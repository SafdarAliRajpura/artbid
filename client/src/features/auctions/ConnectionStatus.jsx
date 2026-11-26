import { cn } from '@/lib/cn';

export function ConnectionStatus({ connected }) {
  return (
    <span
      aria-live="polite"
      className={cn('inline-flex items-center gap-1.5 text-xs', connected ? 'text-success' : 'text-warning')}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full bg-current', !connected && 'motion-safe:animate-pulse')} />
      {connected ? 'Real-time' : 'Reconnecting… refreshing every 5s'}
    </span>
  );
}
