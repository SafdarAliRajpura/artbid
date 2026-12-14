import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useSocketConnected } from '@/hooks/useSocket';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { radioKeyTarget } from '@/lib/radioKeys';
import { formatPrice, formatRelative } from '@/lib/format';
import { FEED_FILTERS, feedLine, filterActivity, groupActivity } from './adminMath';
import { Icon } from './icons';

const keyOf = (item) => `${item.type}|${item.title}|${item.at}`;

/** Each kind of event: its node on the thread, and a small icon for the quiet ones. */
const KIND = {
  bid: { node: 'bg-accent shadow-[0_0_12px_rgb(201_162_77/0.7)]', icon: 'bid', tone: 'text-accent' },
  payment: { node: 'bg-success shadow-[0_0_10px_rgb(63_167_122/0.6)]', icon: 'coin', tone: 'text-success' },
  auction_ended: { node: 'bg-accent', icon: 'hammer', tone: 'text-accent' },
  refund: { node: 'bg-warning', icon: 'undo', tone: 'text-warning' },
  signup: { node: 'border-2 border-info bg-surface', icon: 'signup', tone: 'text-info' },
  message: { node: 'border-2 border-info bg-surface', icon: 'messages', tone: 'text-info' },
  auction_started: { node: 'border-2 border-live bg-surface', icon: 'live', tone: 'text-live' },
  auction_cancelled: { node: 'border-2 border-danger bg-surface', icon: 'ban', tone: 'text-danger' },
  admin: { node: 'border-2 border-fg-subtle bg-surface', icon: 'shield', tone: 'text-fg-subtle' },
};

/** "Live" with a pulsing dot while the socket is connected; "Reconnecting" when it isn't. */
export function LiveIndicator() {
  const connected = useSocketConnected();
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em]',
        connected ? 'border-live/30 text-live' : 'border-line text-fg-subtle'
      )}
    >
      <span className="relative flex size-2">
        {connected && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-live/60 motion-reduce:hidden" />
        )}
        <span className={cn('relative inline-flex size-2 rounded-full', connected ? 'bg-live' : 'bg-fg-subtle')} />
      </span>
      {connected ? 'Live' : 'Reconnecting'}
    </span>
  );
}

/**
 * The live feed as a gold timeline: a thread down the left with a node per event, grouped by
 * when it happened. Bids, payments and sales lead with their amount in gold; everything else is
 * one quiet line. Chips filter by kind and count today's events. New events drop onto the
 * thread with a ripple.
 */
export function ActivityTimeline({
  items,
  fresh,
  status,
  filters = FEED_FILTERS,
  emptyText = 'Nothing has happened yet.',
}) {
  const [filter, setFilter] = useState('all');
  const today = useMemo(() => {
    const day = new Date().toDateString();
    return items.filter((item) => new Date(item.at).toDateString() === day);
  }, [items]);
  const groups = useMemo(
    () => groupActivity(filterActivity(items, filter, filters).slice(0, 30)),
    [items, filter, filters]
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        role="radiogroup"
        aria-label="Show"
        className="mb-3 flex flex-wrap gap-1"
        onKeyDown={(event) => {
          // one Tab stop; arrows (and Home/End) move between the filters and choose as they go
          const current = Math.max(0, filters.findIndex((f) => f.key === filter));
          const next = radioKeyTarget(event.key, current, filters.length);
          if (next === null) return;
          event.preventDefault();
          setFilter(filters[next].key);
          event.currentTarget.querySelectorAll('[role="radio"]')[next]?.focus();
        }}
      >
        {filters.map((f, index) => {
          const count = f.types ? filterActivity(today, f.key, filters).length : null;
          const on = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on || (index === 0 && !filters.some((x) => x.key === filter)) ? 0 : -1}
              onClick={() => setFilter(f.key)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-xs transition-colors',
                on
                  ? 'border-accent/50 bg-accent-soft text-fg'
                  : 'border-line text-fg-muted hover:border-line-strong hover:text-fg'
              )}
            >
              {f.label}
              {count ? (
                <span className={cn('tabular-nums', on ? 'text-accent' : 'text-fg-subtle')} title="today">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 pb-6 [mask-image:linear-gradient(to_bottom,black_calc(100%-3rem),transparent)]">
        {status === 'loading' ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : !groups.length ? (
          <p className="py-10 text-center text-sm text-fg-subtle">
            {filter === 'all' ? emptyText : 'Nothing of this kind yet.'}
          </p>
        ) : (
          <div className="relative">
            {/* the thread */}
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-[7px] top-1 w-px bg-gradient-to-b from-accent/70 via-accent/25 to-transparent"
            />
            <ol aria-live="polite" aria-relevant="additions">
              {groups.map((group) => (
                <li key={group.label}>
                  <p className="relative pb-1 pl-7 pt-3 text-[0.625rem] font-semibold uppercase tracking-[0.18em] text-fg-subtle first:pt-0">
                    {group.label}
                  </p>
                  <ol>
                    {group.items.map((item) => (
                      <TimelineItem key={keyOf(item)} item={item} fresh={fresh?.has(keyOf(item))} />
                    ))}
                  </ol>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

function TimelineItem({ item, fresh }) {
  const kind = KIND[item.type] ?? KIND.admin;
  const { amount, text } = feedLine(item);
  const time = (
    <time dateTime={item.at} className="text-xs text-fg-subtle">
      {formatRelative(item.at)}
    </time>
  );
  const body =
    amount != null ? (
      <>
        <span className="flex items-baseline justify-between gap-3">
          <span className={cn('font-display text-xl leading-tight tabular-nums', kind.tone)}>
            {formatPrice(amount)}
          </span>
          {time}
        </span>
        <span className="mt-0.5 block truncate text-sm text-fg-muted" title={text}>
          {text}
        </span>
      </>
    ) : (
      <span className="flex items-center gap-2">
        <Icon name={kind.icon} className={cn('size-3.5 shrink-0', kind.tone)} />
        <span className="min-w-0 flex-1 truncate text-sm text-fg" title={text}>
          {text}
        </span>
        {time}
      </span>
    );
  const rowClass = cn(
    'block rounded-lg py-2 pl-7 pr-2 transition-colors',
    item.link && 'hover:bg-hover',
    fresh && 'bg-accent-soft motion-safe:animate-[feed-in_0.6s_cubic-bezier(0.22,1,0.36,1)_both]'
  );
  return (
    <li className="relative">
      {/* the node on the thread */}
      <span
        aria-hidden="true"
        className={cn(
          'absolute left-[3px] size-[9px] rounded-full',
          amount != null ? 'top-[1.05rem]' : 'top-[0.95rem]',
          kind.node
        )}
      >
        {fresh && <span className="absolute -inset-1.5 animate-ping rounded-full bg-accent/50 motion-reduce:hidden" />}
      </span>
      {item.link ? (
        <Link to={item.link} className={rowClass}>
          {body}
        </Link>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
    </li>
  );
}
