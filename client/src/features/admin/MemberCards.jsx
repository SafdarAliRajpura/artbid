import { Alert, Button, LoadMore, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDateTime, formatRelative } from '@/lib/format';
import { responsiveImage } from '@/lib/images';
import { roleLabel } from '@/lib/roles';
import { memberFigures, memberNumber } from './adminMath';
import { Icon } from './icons';

const SINCE = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' });

/** The member's portrait in a gold oval, like a cameo; their initials when there's no photo. */
function Cameo({ member, size = 'h-20 w-16' }) {
  const initials =
    member.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '?';
  return (
    <span
      className={cn(
        'relative block shrink-0 rounded-[50%] p-[3px] shadow-[0_8px_20px_-8px_rgb(0_0_0/0.55)]',
        'bg-[linear-gradient(145deg,#f0d999,#b08a3a_45%,#e9cf8f_70%,#85672c)]',
        size
      )}
    >
      <span className="block size-full overflow-hidden rounded-[50%] ring-1 ring-black/20">
        {member.avatarUrl ? (
          <img
            {...responsiveImage(member.avatarUrl, { width: 64 })}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center bg-[radial-gradient(circle_at_35%_30%,var(--surface-raised),var(--canvas))] font-display text-2xl text-accent">
            {initials}
          </span>
        )}
      </span>
      {member.profile?.isVerified && (
        // the gold rosette of a verified artist
        <span
          title="Verified artist"
          className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full bg-accent text-accent-fg shadow-[0_0_0_2px_var(--surface),0_2px_6px_rgb(0_0_0/0.4)]"
        >
          <Icon name="check" className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </span>
  );
}

function MemberCard({ member: u, me, onOpen, onToggleActive, onToggleVerified }) {
  const off = !u.isActive;
  const artist = u.role === 'artist';
  const open = (event) => {
    if (!event.target.closest('a, button')) onOpen(u);
  };
  const canManage = u.role !== 'admin' && u.id !== me?.id;

  return (
    <article
      onClick={open}
      className={cn(
        'group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-surface shadow-card transition-[border-color,box-shadow,translate] duration-300 ease-gallery hover:-translate-y-1 hover:shadow-frame',
        off ? 'border-danger/30' : 'border-line hover:border-line-strong'
      )}
    >
      {/* engraved lines in the corner, like the security pattern on a printed card */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full opacity-[0.07] [background:repeating-radial-gradient(circle,var(--accent)_0_1px,transparent_1px_7px)]"
      />
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent to-transparent',
          off ? 'via-danger/50' : 'via-accent/70'
        )}
      />

      <div className="flex items-center justify-between px-5 pt-4 text-[0.625rem] font-semibold uppercase tracking-[0.22em] text-fg-subtle">
        <span>ArtBid · Member</span>
        <span className="font-mono tracking-[0.12em] text-accent">{memberNumber(u.memberNo)}</span>
      </div>

      <div className={cn('flex items-center gap-4 px-5 pt-4', off && 'opacity-60 grayscale')}>
        <Cameo member={u} />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpen(u)}
            className="block max-w-full truncate text-left font-display text-xl leading-snug text-fg transition-colors hover:text-accent focus-visible:text-accent"
          >
            {u.name}
          </button>
          <a
            href={`mailto:${u.email}`}
            className="block truncate text-xs text-fg-subtle hover:text-accent max-sm:py-1.5"
            title={`Email ${u.name}`}
          >
            {u.email}
          </a>
          {/* the ribbon: what kind of member */}
          <span
            className={cn(
              'mt-2 inline-flex items-center gap-1.5 py-0.5 pl-2 pr-3 text-[0.625rem] font-semibold uppercase tracking-[0.18em] [clip-path:polygon(0_0,100%_0,calc(100%-7px)_50%,100%_100%,0_100%)]',
              artist ? 'bg-accent-soft text-accent' : 'bg-info/10 text-info'
            )}
          >
            <Icon name={artist ? 'brush' : 'bid'} className="size-3" />
            {roleLabel(u.role)}
            {u.profile?.isVerified && <span className="text-fg-muted">· Verified</span>}
          </span>
        </div>
      </div>

      <dl className={cn('flex gap-6 px-5 pt-4', off && 'opacity-60')}>
        {memberFigures(u).map((f) => (
          <div key={f.label}>
            <dt className="sr-only">{f.label}</dt>
            <dd className="font-display text-2xl leading-none tabular-nums text-accent">{f.value}</dd>
            <dd
              aria-hidden="true"
              className="mt-1 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-fg-subtle"
            >
              {f.label}
            </dd>
          </div>
        ))}
      </dl>

      <span aria-hidden="true" className="flex-1" />
      <div className="mt-4 flex min-h-12 items-center gap-2 border-t border-dashed border-line-strong px-5 py-3 text-xs text-fg-subtle">
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block truncate" title={formatDateTime(u.createdAt)}>
            Since {SINCE.format(new Date(u.createdAt))}
          </span>
          <span className="block truncate" title={u.lastLoginAt ? formatDateTime(u.lastLoginAt) : undefined}>
            {u.lastLoginAt ? `Seen ${formatRelative(u.lastLoginAt)}` : 'Never signed in'}
          </span>
        </span>
        {canManage && (
          <span className="flex shrink-0 gap-1">
            {u.profile && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onToggleVerified(u)}
                aria-label={`${u.profile.isVerified ? 'Unverify' : 'Verify'} ${u.name}`}
              >
                {u.profile.isVerified ? 'Unverify' : 'Verify'}
              </Button>
            )}
            <Button
              size="sm"
              variant={off ? 'ghost-success' : 'ghost-danger'}
              onClick={() => onToggleActive(u)}
              aria-label={`${off ? 'Reactivate' : 'Deactivate'} ${u.name}`}
            >
              {off ? 'Reactivate' : 'Deactivate'}
            </Button>
          </span>
        )}
      </div>

      {off && (
        // stamped across the card: this account can't sign in
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[4.75rem] right-5 rotate-[-10deg] rounded-md border-2 border-danger/70 px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.2em] text-danger/90 shadow-[0_2px_10px_rgb(0_0_0/0.15)]"
        >
          Deactivated
        </span>
      )}
    </article>
  );
}

/**
 * Members as auction-house membership cards: a gold cameo portrait, their member number, a
 * ribbon for collector or artist, their big numbers and when they joined and were last seen.
 * Deactivated cards are greyed and stamped. Click a card for the member's full record.
 */
export function MemberCards({ list, empty, me, onOpen, onToggleActive, onToggleVerified }) {
  if (list.status === 'loading' && !list.items.length) {
    return (
      <div className="grid gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-64 rounded-xl" />
        ))}
      </div>
    );
  }
  if (list.status === 'error' && !list.items.length) {
    return (
      <Alert>
        {list.error?.message || "Couldn't load the members."}{' '}
        <Button variant="ghost" size="sm" onClick={list.reload}>
          Try again
        </Button>
      </Alert>
    );
  }
  if (!list.items.length) {
    return (
      <p className="rounded-xl border border-dashed border-line-strong px-6 py-14 text-center text-fg-muted">{empty}</p>
    );
  }
  return (
    <div className="space-y-6">
      <div className="grid gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-3" data-reveal-stagger>
        {list.items.map((u) => (
          <MemberCard
            key={u.id}
            member={u}
            me={me}
            onOpen={onOpen}
            onToggleActive={onToggleActive}
            onToggleVerified={onToggleVerified}
          />
        ))}
      </div>
      <p className="text-center text-xs text-fg-subtle">
        Showing {list.items.length} of {list.meta?.total ?? list.items.length}
      </p>
      <LoadMore list={list} />
    </div>
  );
}
