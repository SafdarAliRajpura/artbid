import { Fragment, useEffect, useRef } from 'react';
import { useCountdown } from '@/hooks/useCountdown';
import { cn } from '@/lib/cn';

const pad = (n) => String(n).padStart(2, '0');

function describe(c) {
  const parts = [];
  if (c.days) parts.push(`${c.days} ${c.days === 1 ? 'day' : 'days'}`);
  if (c.hours) parts.push(`${c.hours} ${c.hours === 1 ? 'hour' : 'hours'}`);
  if (!c.days) parts.push(`${c.minutes} ${c.minutes === 1 ? 'minute' : 'minutes'}`);
  return parts.join(' ');
}

function Segment({ value, label }) {
  const text = pad(value);
  return (
    <div className="flex flex-col items-center">
      <span className="whitespace-nowrap font-sans text-4xl font-semibold leading-none tabular-nums sm:text-5xl" aria-hidden="true">
        {text.split('').map((digit, i) => (
          // key changes only when this digit changes → only that digit animates
          <span key={`${i}-${digit}`} className="inline-block motion-safe:animate-tick-in">
            {digit}
          </span>
        ))}
      </span>
      <span className="eyebrow mt-2 text-fg-subtle">{label}</span>
    </div>
  );
}

/** Large animated countdown. Turns ember-red in the final minute and pulses in the last 10 seconds. */
export function Countdown({ target, label = 'Ends in', onComplete }) {
  const c = useCountdown(target);
  const fired = useRef(false);

  useEffect(() => {
    if (c.isOver && !fired.current) {
      fired.current = true;
      onComplete?.();
    }
    if (!c.isOver) fired.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.isOver]);

  const segments = [c.days > 0 && ['Days', c.days], ['Hours', c.hours], ['Min', c.minutes], ['Sec', c.seconds]].filter(Boolean);

  return (
    <div
      role="timer"
      className={cn(
        'flex items-start gap-2 transition-colors duration-300 sm:gap-3',
        c.urgent ? 'text-live' : 'text-fg',
        c.critical && 'motion-safe:animate-pulse'
      )}
    >
      {segments.map(([segmentLabel, value], index) => (
        <Fragment key={segmentLabel}>
          {index > 0 && (
            <span aria-hidden="true" className="text-3xl leading-none text-fg-subtle sm:text-4xl">
              :
            </span>
          )}
          <Segment value={value} label={segmentLabel} />
        </Fragment>
      ))}
      <span className="sr-only">{c.isOver ? `${label} now` : `${label} ${describe(c)}`}</span>
    </div>
  );
}

/** Small text countdown for cards and lists: "2d 4h", "3h 05m", "4m 09s". */
export function CompactCountdown({ target, overText = 'Closing…', className }) {
  const c = useCountdown(target);
  if (c.isOver) return <span className={className}>{overText}</span>;

  const text = c.days
    ? `${c.days}d ${c.hours}h`
    : c.hours
      ? `${c.hours}h ${pad(c.minutes)}m`
      : `${c.minutes}m ${pad(c.seconds)}s`;

  return <span className={cn('tabular-nums', c.urgent && 'text-live', className)}>{text}</span>;
}
