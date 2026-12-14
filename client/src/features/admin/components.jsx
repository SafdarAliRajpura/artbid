import { useEffect, useId, useRef, useState } from 'react';
import { Alert, Button, Dialog, Input, Textarea } from '@/components/ui';
import { formatAmount, formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/errors';
import { radioKeyTarget } from '@/lib/radioKeys';
import { responsiveImage } from '@/lib/images';
import { Icon } from './icons';
import { delta } from './adminMath';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A number that counts up to its value (and on to the next one), written straight to the DOM. */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IN'), duration = 900, className }) {
  const ref = useRef(null);
  const shown = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || value == null) return undefined;
    const from = shown.current;
    if (reducedMotion() || from === value) {
      shown.current = value;
      el.textContent = format(value);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - k) ** 3;
      shown.current = from + (value - from) * eased;
      el.textContent = format(shown.current);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);
  return (
    <span className={cn('tabular-nums', className)} aria-label={value == null ? undefined : format(value)}>
      <span ref={ref} aria-hidden="true">
        {format(0)}
      </span>
    </span>
  );
}

/** "▲ 24% vs previous 30 days" */
export function DeltaPill({ value, previous, days, invert = false }) {
  const d = delta(value, previous);
  if (!d) return null;
  const good = invert ? d.direction === 'down' : d.direction === 'up';
  const tone = d.direction === 'flat' ? 'text-fg-subtle' : good ? 'text-success' : 'text-danger';
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs', tone)}>
      {d.direction !== 'flat' && <Icon name={d.direction === 'up' ? 'up' : 'down'} className="size-3.5" strokeWidth={2.2} />}
      <span className="tabular-nums">{d.pct == null ? 'New' : `${Math.abs(d.pct)}%`}</span>
      <span className="text-fg-subtle">vs previous {days} days</span>
    </span>
  );
}

/**
 * A card that tilts toward the pointer with a soft light under it (CSS variables, no re-render).
 * Used for the key numbers.
 */
export function TiltCard({ className, children, as: Comp = 'div', padded = true, ...props }) {
  const ref = useRef(null);
  const onMove = (event) => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    el.style.setProperty('--rx', `${(0.5 - y) * 6}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * 8}deg`);
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
  };
  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };
  return (
    <Comp
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={cn(
        'group relative overflow-hidden rounded-xl border border-line bg-surface shadow-card',
        padded && 'p-4 sm:p-5',
        'transition-[transform,border-color,box-shadow] duration-300 ease-gallery [transform:perspective(900px)_rotateX(var(--rx,0))_rotateY(var(--ry,0))]',
        'hover:border-line-strong hover:shadow-frame',
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 [background:radial-gradient(260px_circle_at_var(--mx,50%)_var(--my,0%),var(--accent-soft),transparent_70%)]"
      />
      <div className="relative">{children}</div>
    </Comp>
  );
}

export function KpiCard({ label, icon, value, format, sub, children, style }) {
  return (
    <TiltCard style={style}>
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow text-fg-subtle">{label}</p>
        {icon && (
          <span className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent transition-transform duration-500 group-hover:rotate-[8deg] group-hover:scale-110 sm:inline-flex">
            <Icon name={icon} className="size-[1.1rem]" />
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-3xl leading-none text-fg sm:text-4xl">
        {value == null ? '—' : <CountUp value={value} format={format} />}
      </p>
      {sub && <p className="mt-2 text-xs text-fg-muted sm:text-sm">{sub}</p>}
      {children && <div className="mt-2">{children}</div>}
    </TiltCard>
  );
}

/** A titled panel. */
/** Something didn't load: what went wrong and a way to try again (the same card on every admin page). */
export function LoadError({ error, fallback = "Couldn't load this.", onRetry, className }) {
  return (
    <Alert className={className}>
      {errorMessage(error, fallback)}{' '}
      {onRetry && (
        <Button variant="ghost" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Alert>
  );
}

export function Panel({ title, eyebrow, action, className, children, ...props }) {
  return (
    <section className={cn('rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6', className)} {...props}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            {eyebrow && <p className="eyebrow text-fg-subtle">{eyebrow}</p>}
            {title && <h2 className="mt-1 font-display text-2xl text-fg">{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * Segmented control: [{ value, label, count? }]. A radio group, so it is one Tab stop:
 * arrow keys (and Home/End) move between the options and choose as they go.
 */
export function Tabs({ value, onChange, options, label }) {
  const refs = useRef([]);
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
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {options.map((opt, index) => {
        const active = opt.value === value;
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
              'shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm transition-colors duration-200',
              active ? 'bg-accent text-accent-fg shadow-glow' : 'text-fg-muted hover:bg-hover hover:text-fg'
            )}
          >
            {opt.label}
            {opt.count != null && (
              <span className={cn('ml-1.5 tabular-nums', active ? 'opacity-80' : 'text-fg-subtle')}>{opt.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** A search field that reports its value after typing pauses. */
export function SearchBox({ value, onChange, placeholder, label }) {
  const [text, setText] = useState(value ?? '');
  useEffect(() => {
    const timer = setTimeout(() => text !== value && onChange(text.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{label}</span>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-full border border-line bg-surface-sunken pl-9 pr-4 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
      />
    </label>
  );
}

/**
 * Confirm an admin action that needs a reason (it goes into the action log, and often to the
 * person affected). Optional `amount` field for refunds.
 */
export function ReasonDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  tone = 'danger',
  amount,
  reasonHint,
}) {
  const [reason, setReason] = useState('');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Unique per dialog: a page can hold several (the page's own and one in the side panel), and the
  // confirm button finds its form by id.
  const formId = useId();

  useEffect(() => {
    if (open) {
      setReason('');
      setValue(amount?.max != null ? String(amount.max) : '');
      setError(null);
      setBusy(false);
    }
  }, [open, amount?.max]);

  const tooShort = reason.trim().length < 3;
  const amountValue = Number(value);
  const badAmount = amount && (!(amountValue > 0) || amountValue > amount.max);

  async function submit(event) {
    event.preventDefault();
    if (tooShort || badAmount) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm({ reason: reason.trim(), amount: amount ? amountValue : undefined });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={busy}
            disabled={tooShort || badAmount}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        {amount && (
          <Input
            label={`Amount (up to ${formatAmount(amount.max)})`}
            type="number"
            inputMode="decimal"
            min="1"
            step="0.01"
            max={amount.max}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            error={value && badAmount ? `Enter an amount between ₹1 and ${formatAmount(amount.max)}` : undefined}
          />
        )}
        <Textarea
          label="Reason"
          hint={reasonHint ?? 'Kept in the action log.'}
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
        />
      </form>
    </Dialog>
  );
}

/** Small "status · when" table cell helpers. */
export const money = (n) => formatPrice(n ?? 0);

/**
 * A small artwork picture. `px` is the size it's shown at, so the CDN sends a sharp image;
 * pass a `size-*` class to change its size (the default is 44px).
 */
export function Thumb({ image, alt = '', className, px = 44 }) {
  const size = /size-/.test(className ?? '') ? '' : 'size-11';
  return image?.url ? (
    <img
      {...responsiveImage(image, { width: px })}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn('shrink-0 rounded-md object-cover ring-1 ring-line', size, className)}
    />
  ) : (
    <span className={cn('shrink-0 rounded-md bg-hover ring-1 ring-line', size, className)} />
  );
}
