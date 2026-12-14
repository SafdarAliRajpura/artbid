import { useRef } from 'react';
import { cn } from '@/lib/cn';
import { radioKeyTarget } from '@/lib/radioKeys';
import { useScrollEdges } from '@/hooks/useScrollEdges';

const TONES = {
  // the public site: a sunken track with the chosen segment raised out of it
  raised: {
    track: 'border-line bg-surface-sunken',
    on: 'bg-surface-raised text-fg shadow-card ring-1 ring-line-strong',
    off: 'text-fg-muted hover:text-fg',
    count: 'text-fg-subtle',
  },
  // the dashboard: the chosen segment in solid gold
  accent: {
    track: 'border-line bg-surface',
    on: 'bg-accent text-accent-fg shadow-glow',
    off: 'text-fg-muted hover:bg-hover hover:text-fg',
    count: 'opacity-80',
  },
};

/**
 * One choice from a few: [{ value, label, count?, dot? }] (`dot` is a colour class for a small
 * leading dot). A radio group, so it is a single Tab stop: arrows, Home and End move and choose.
 * It never wraps; on narrow screens it scrolls sideways and fades at the edge that hides options.
 */
export function SegmentedControl({ label, value, onChange, options, tone = 'raised', size = 'md', className }) {
  const refs = useRef([]);
  const scroll = useScrollEdges();
  const t = TONES[tone];
  const checked = Math.max(0, options.findIndex((opt) => opt.value === value));

  const onKeyDown = (event, index) => {
    const next = radioKeyTarget(event.key, index, options.length);
    if (next === null) return;
    event.preventDefault();
    refs.current[next]?.focus();
    if (options[next].value !== value) onChange(options[next].value);
  };

  return (
    <div
      ref={scroll.ref}
      role="radiogroup"
      aria-label={label}
      style={scroll.style}
      className={cn(
        'scroll-fade-x inline-flex max-w-full gap-1 overflow-x-auto rounded-full border p-1',
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        t.track,
        className
      )}
    >
      {options.map((opt, index) => {
        const active = index === checked && opt.value === value;
        return (
          <button
            key={String(opt.value)}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={index === checked ? 0 : -1}
            onClick={() => onChange(opt.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full transition-colors duration-200',
              size === 'sm' ? 'px-3 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
              active ? t.on : t.off
            )}
          >
            {opt.dot && <span className={cn('size-1.5 shrink-0 rounded-full', opt.dot)} aria-hidden="true" />}
            {opt.label}
            {opt.count != null && <span className={cn('tabular-nums', active ? t.count : 'text-fg-subtle')}>{opt.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
