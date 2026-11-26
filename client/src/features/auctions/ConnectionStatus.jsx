import { cn } from '@/lib/cn';

/**
 * Live-update indicator. Before the first connection it says "Connecting…" (the page still
 * polls meanwhile); "Reconnecting…" is only shown after a connection was actually lost.
 */
export function ConnectionStatus({ connected, everConnected = false }) {
  const label = connected ? 'Real-time' : everConnected ? 'Reconnecting… refreshing every 5s' : 'Connecting…';
  return (
    <span
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1.5 text-xs',
        connected ? 'text-success' : everConnected ? 'text-warning' : 'text-fg-subtle'
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full bg-current', !connected && 'motion-safe:animate-pulse')} />
      {label}
    </span>
  );
}
