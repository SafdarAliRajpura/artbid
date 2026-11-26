import { cn } from '@/lib/cn';

const tones = {
  neutral: 'bg-white/5 text-fg-muted ring-line-strong',
  accent: 'bg-accent-soft text-accent ring-accent/30',
  live: 'bg-live/10 text-live ring-live/30',
  success: 'bg-success/10 text-success ring-success/30',
  warning: 'bg-warning/10 text-warning ring-warning/30',
  danger: 'bg-danger/10 text-danger ring-danger/30',
  info: 'bg-info/10 text-info ring-info/30',
};

export function Badge({ tone = 'neutral', dot = false, pulse = false, className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold uppercase leading-none tracking-[0.14em] ring-1 ring-inset',
        tones[tone],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn('size-1.5 rounded-full bg-current', pulse && 'motion-safe:animate-live-pulse')}
        />
      )}
      {children}
    </span>
  );
}

const STATUS = {
  scheduled: { tone: 'info', label: 'Upcoming' },
  live: { tone: 'live', label: 'Live', dot: true, pulse: true },
  ended: { tone: 'neutral', label: 'Ended' },
  cancelled: { tone: 'danger', label: 'Cancelled' },
};

export function AuctionStatusBadge({ status, ...props }) {
  const config = STATUS[status] ?? STATUS.ended;
  return (
    <Badge tone={config.tone} dot={config.dot} pulse={config.pulse} {...props}>
      {config.label}
    </Badge>
  );
}
