import { useState } from 'react';
import { Avatar, Button } from '@/components/ui';
import { formatAmount, formatPrice, formatRelative } from '@/lib/format';
import { responsiveImage } from '@/lib/images';
import { cn } from '@/lib/cn';
import { usePanel } from './panels';

const SHOW = 6;

/** A gold coin that spins as it rolls along a track (left → right, or back for refunds). */
function Coin({ delay = 0, back = false, refund = false }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 [perspective:200px]',
        'left-1/2 motion-safe:animate-[coin-travel_3.2s_cubic-bezier(0.45,0,0.55,1)_infinite]',
        back && 'motion-safe:[animation-direction:reverse]'
      )}
      style={{ animationDelay: `${delay}s` }}
    >
      <span
        className={cn(
          'flex size-6 items-center justify-center rounded-full text-[0.625rem] font-bold motion-safe:animate-[coin-spin_1.1s_linear_infinite]',
          refund
            ? 'bg-[radial-gradient(circle_at_35%_30%,#ffb0b0,#d64545_60%,#8f2424)] text-white shadow-[0_0_12px_rgb(240_106_110/0.7),inset_0_0_0_2px_rgb(255_255_255/0.25)]'
            : 'bg-[radial-gradient(circle_at_35%_30%,#fff3c4,#d9b46a_55%,#85672c)] text-[#5e4920] shadow-[0_0_14px_rgb(233_207_143/0.75),inset_0_0_0_2px_rgb(255_255_255/0.3)]'
        )}
        style={{ animationDelay: `${delay}s` }}
      >
        ₹
      </span>
    </span>
  );
}

/** The path a coin rolls along: a softly glowing gold line ending in an arrow. */
function Track({ delay, refund, label, refundLabel }) {
  return (
    <div className="relative h-14 min-w-12">
      <span
        aria-hidden="true"
        className="absolute inset-x-1 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--accent)_70%,transparent)_15%,color-mix(in_oklab,var(--accent)_70%,transparent)_85%,transparent)]"
      />
      <span
        aria-hidden="true"
        className="absolute right-0 top-1/2 size-2.5 -translate-y-1/2 rotate-45 border-r-2 border-t-2 border-accent/70"
      />
      <Coin delay={delay} />
      {refund && <Coin delay={delay + 1.6} back refund />}
      {label && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold tabular-nums text-accent">
          {label}
        </span>
      )}
      {refundLabel && (
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-danger/10 px-2 py-0.5 text-[0.6875rem] font-medium tabular-nums text-danger">
          {refundLabel}
        </span>
      )}
    </div>
  );
}

export function Frame({ image, title, size = 'size-16' }) {
  return (
    <span
      className={cn(
        'block shrink-0 rounded-[3px] bg-[linear-gradient(135deg,#f1da98,#c9a24d_35%,#8a6a2c_60%,#e6c97f)] p-[3px] shadow-[0_6px_18px_rgb(0_0_0/0.35)] transition-transform duration-300 group-hover:-rotate-2 group-hover:scale-105',
        size
      )}
    >
      {image?.url ? (
        <img
          {...responsiveImage(image, { width: 72 })}
          alt={title}
          loading="lazy"
          className="size-full rounded-[1px] object-cover"
        />
      ) : (
        <span className="block size-full bg-hover" />
      )}
    </span>
  );
}

function Person({ name, avatar, role, align = 'left' }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5', align === 'right' && 'flex-row-reverse text-right')}>
      <Avatar name={name} src={avatar} size="lg" className="ring-2 ring-accent/30" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-fg">{name}</span>
        <span className="block text-xs text-fg-subtle">{role}</span>
      </span>
    </span>
  );
}

/**
 * Where the money goes, one sale per row, readable as a sentence: the collector, a gold coin
 * rolling into the artwork's frame, and on to the artist. Refunds roll back in red. Click a row
 * for the payment's details.
 */
export function CoinJourneys({ data }) {
  const { open } = usePanel();
  const [all, setAll] = useState(false);
  const rows = all ? data.flows : data.flows.slice(0, SHOW);
  const biggest = data.flows.reduce((top, f) => (!top || f.amount > top.amount ? f : top), null);

  if (!data.flows.length) return <p className="py-10 text-center text-sm text-fg-subtle">No paid sales in this period yet.</p>;

  return (
    <div>
      {/* the headline numbers */}
      <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Paid by collectors', formatPrice(data.totals.paid), 'text-accent'],
          ['Sales', String(data.totals.payments), 'text-fg'],
          ['Refunded', formatAmount(data.totals.refunded), data.totals.refunded ? 'text-danger' : 'text-fg'],
          ['Biggest sale', biggest ? formatPrice(biggest.amount) : '—', 'text-fg'],
        ].map(([label, value, tone]) => (
          <div key={label} className="rounded-lg bg-surface-raised px-3 py-2">
            <dt className="text-xs text-fg-subtle">{label}</dt>
            <dd className={cn('font-display text-2xl tabular-nums', tone)}>{value}</dd>
          </div>
        ))}
      </dl>

      <ol className="space-y-2" data-reveal-stagger>
        {rows.map((f, i) => {
          const delay = i * 0.55;
          const sentence = `${f.collectorName} paid ${formatPrice(f.amount)} for "${f.artworkTitle}", which went to ${f.artistName}${f.refunded ? `; ${formatAmount(f.refunded)} was refunded` : ''}.`;
          return (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => open('payment', f.id)}
                className="group w-full rounded-xl border border-line bg-surface px-3 py-3 text-left transition-colors hover:border-line-strong hover:bg-hover sm:px-4"
                aria-label={sentence}
              >
                {/* wide screens: collector → coin → artwork → coin → artist */}
                <span
                  className="hidden items-center gap-3 sm:grid sm:grid-cols-[minmax(0,12rem)_1fr_auto_1fr_minmax(0,12rem)]"
                  aria-hidden="true"
                >
                  <Person name={f.collectorName} avatar={f.collectorAvatar} role={`paid ${formatRelative(f.paidAt)}`} />
                  <Track
                    delay={delay}
                    refund={f.refunded > 0}
                    label={formatPrice(f.amount)}
                    refundLabel={f.refunded ? `${formatAmount(f.refunded)} back` : ''}
                  />
                  <span className="flex w-32 flex-col items-center gap-1.5">
                    <Frame image={f.image} title={f.artworkTitle} />
                    <span className="w-full truncate text-center text-xs text-fg-muted">{f.artworkTitle}</span>
                  </span>
                  <Track delay={delay + 1.6} refund={f.refunded > 0} />
                  <Person name={f.artistName} avatar={f.artistAvatar} role="received" align="right" />
                </span>

                {/* phones: the same journey, compact, then the sentence */}
                <span className="grid grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-2 sm:hidden" aria-hidden="true">
                  <Avatar name={f.collectorName} src={f.collectorAvatar} />
                  <Track delay={delay} refund={f.refunded > 0} />
                  <Frame image={f.image} title={f.artworkTitle} size="size-11" />
                  <Track delay={delay + 1.6} refund={f.refunded > 0} />
                  <Avatar name={f.artistName} src={f.artistAvatar} />
                </span>
                <span className="mt-1 block text-sm text-fg-muted sm:hidden">
                  <span className="text-fg">{f.collectorName}</span> paid{' '}
                  <span className="font-semibold text-accent">{formatPrice(f.amount)}</span> for{' '}
                  <span className="text-fg">{f.artworkTitle}</span> → <span className="text-fg">{f.artistName}</span>
                  {f.refunded > 0 && <span className="text-danger"> · {formatAmount(f.refunded)} refunded</span>}
                </span>
                <span className="mt-1 block text-right text-[0.6875rem] text-fg-subtle sm:mt-0 sm:hidden">
                  {formatRelative(f.paidAt)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-fg-subtle">
        <span className="flex flex-wrap gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#d9b46a]" /> Paid, on its way to the artist
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-danger" /> Refunded, back to the collector
          </span>
          <span>Newest first · click a sale for its details</span>
        </span>
        {data.flows.length > SHOW && (
          <Button size="sm" variant="ghost" onClick={() => setAll((v) => !v)}>
            {all ? 'Show fewer' : `Show all ${data.flows.length} sales`}
          </Button>
        )}
      </div>
    </div>
  );
}
