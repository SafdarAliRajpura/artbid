import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { cn } from '@/lib/cn';
import { CountUp, TiltCard } from './components';
import { Icon } from './icons';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The plaques' wording, from the overview's totals: one line of context each. */
export function housePlaques({ totals, live = 0, days }) {
  const joined = (n) => (n ? `+${n} joined in ${days} days` : `No one new in ${days} days`);
  const onShow = totals.artworks - totals.hiddenArtworks;
  return [
    {
      key: 'collectors',
      label: 'Collectors',
      icon: 'users',
      value: totals.collectors,
      context: joined(totals.newCollectors ?? 0),
      to: `${paths.adminUsers}?role=bidder`,
    },
    {
      key: 'artists',
      label: 'Artists',
      icon: 'brush',
      value: totals.artists,
      context: joined(totals.newArtists ?? 0),
      to: `${paths.adminUsers}?role=artist`,
    },
    {
      key: 'artworks',
      label: 'Artworks',
      icon: 'artworks',
      value: totals.artworks,
      context: `${onShow} on show · ${live} live now`,
      to: paths.adminArtworks,
    },
    {
      key: 'hidden',
      label: 'Hidden artworks',
      icon: 'eyeOff',
      value: totals.hiddenArtworks,
      context: totals.hiddenArtworks
        ? `${plural(totals.hiddenArtworks, 'work')} kept out of the gallery`
        : 'All on show',
      attention: totals.hiddenArtworks > 0,
      to: `${paths.adminArtworks}?hidden=true`,
    },
    {
      key: 'messages',
      label: 'Open messages',
      icon: 'messages',
      value: totals.openMessages,
      context: totals.openMessages ? 'Waiting for a reply' : 'Inbox clear',
      attention: totals.openMessages > 0,
      to: paths.adminMessages,
    },
  ];
}

/**
 * One museum plaque: a gold medallion, a number that counts up, the label in small caps under a
 * gold hairline, and a line of context. Plaques that need you carry an amber dot and "Review".
 * Renders as whatever `as` is (a Link, a button), with the rest of the props passed through;
 * `still` is for a plaque that goes nowhere: no arrow, and an amber dot without "Review".
 */
export function Plaque({ icon, value, format, label, context, attention, still = false, className, ...props }) {
  return (
    <TiltCard className={cn('flex flex-col text-left', attention && 'border-warning/40', className)} {...props}>
      {/* a sheen that sweeps across on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -translate-x-full -skew-x-12 bg-gradient-to-r from-transparent via-accent/10 to-transparent transition-transform duration-[1100ms] ease-out group-hover:translate-x-[420%] motion-reduce:hidden"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex size-10 items-center justify-center rounded-full border border-accent/35 bg-accent-soft text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] ring-4 ring-accent/5 transition-transform duration-500 group-hover:rotate-[8deg] group-hover:scale-110">
          <Icon name={icon} className="size-[1.1rem]" />
        </span>
        {attention ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warning" aria-hidden={still}>
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-warning/60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-warning" />
            </span>
            {!still && 'Review'}
          </span>
        ) : still ? null : (
          <span
            aria-hidden="true"
            className="-translate-x-1 text-accent opacity-0 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100"
          >
            →
          </span>
        )}
      </div>
      <p className="mt-4 truncate font-display text-3xl leading-none tabular-nums text-fg sm:text-4xl">
        {value == null ? '—' : <CountUp value={value} format={format} />}
      </p>
      <p className="mt-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-fg-subtle">{label}</p>
      <span
        aria-hidden="true"
        className="my-3 block h-px bg-gradient-to-r from-accent/60 via-accent/20 to-transparent"
      />
      <p className={cn('text-xs', attention ? 'text-warning' : 'text-fg-muted')}>{context}</p>
    </TiltCard>
  );
}

/** "The house": the site's standing counts as museum plaques, each a link to its list. */
export function HousePlaques({ totals, live, days }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5" data-reveal-stagger>
      {housePlaques({ totals, live, days }).map((p) => (
        <Plaque
          key={p.key}
          as={Link}
          to={p.to}
          aria-label={`${p.label}: ${p.value}. ${p.context}`}
          icon={p.icon}
          value={p.value}
          label={p.label}
          context={p.context}
          attention={p.attention}
          className="max-sm:last:col-span-2"
        />
      ))}
    </div>
  );
}
