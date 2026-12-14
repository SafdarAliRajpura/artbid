import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useAsync } from '@/hooks/useAsync';
import { useToast } from '@/context/ToastContext';
import { Alert, Avatar, Badge, Button, Input, Skeleton } from '@/components/ui';
import { formatDateTime, formatPrice, toDateTimeLocal } from '@/lib/format';
import { cn } from '@/lib/cn';
import { adminApi } from '@/features/admin/api';
import { LoadError, Panel, Tabs, Thumb } from '@/features/admin/components';
import { errorMessage } from '@/lib/errors';
import { Icon } from '@/features/admin/icons';
import { PageHeader } from '@/features/admin/listing';
import { clearSiteCache } from '@/features/site/site';

const MAX_PINNED = 8;
const TONES = [
  { value: 'info', label: 'Info' },
  { value: 'celebrate', label: 'Celebration' },
  { value: 'warning', label: 'Warning' },
];
const BANNER_LOOK = {
  info: 'bg-[color-mix(in_oklab,var(--info)_16%,var(--surface))]',
  celebrate:
    'bg-[linear-gradient(90deg,color-mix(in_oklab,var(--accent)_22%,var(--surface)),color-mix(in_oklab,var(--copper)_18%,var(--surface)))]',
  warning: 'bg-[color-mix(in_oklab,var(--warning)_20%,var(--surface))]',
};
const STATE_TONE = { live: 'success', scheduled: 'info', ended: 'neutral' };

/* ---------- announcement ---------- */

function AnnouncementCard({ site, onSaved }) {
  const toast = useToast();
  const current = site.announcement;
  const [form, setForm] = useState({ text: '', link: '', linkLabel: '', tone: 'info', startsAt: '', endsAt: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  async function post(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const next = await adminApi.postAnnouncement({
        ...form,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      });
      clearSiteCache();
      onSaved(next);
      setForm({ text: '', link: '', linkLabel: '', tone: 'info', startsAt: '', endsAt: '' });
      toast.show({
        tone: 'success',
        title: 'Announcement posted',
        message: 'It replaces any earlier one, and visitors who closed the last one will see it.',
      });
    } catch (err) {
      setError(errorMessage(err, 'The announcement could not be posted'));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      onSaved(await adminApi.removeAnnouncement());
      clearSiteCache();
      toast.show({ tone: 'success', title: 'Announcement removed' });
    } catch (err) {
      toast.show({ tone: 'danger', title: errorMessage(err, 'It could not be removed') });
    } finally {
      setBusy(false);
    }
  }

  const preview = form.text.trim() ? form : current;

  return (
    <Panel eyebrow="Across the whole site" title="Announcement">
      {current ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-raised px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATE_TONE[current.state]} dot={current.state === 'live'} pulse={current.state === 'live'}>
                {current.state === 'live' ? 'Showing now' : current.state === 'scheduled' ? 'Scheduled' : 'Ended'}
              </Badge>
              <span className="text-xs text-fg-subtle">
                {current.startsAt ? `from ${formatDateTime(current.startsAt)}` : `posted ${formatDateTime(current.postedAt)}`}
                {current.endsAt ? ` until ${formatDateTime(current.endsAt)}` : ''}
              </span>
            </div>
            <p className="mt-1 truncate text-sm text-fg">{current.text}</p>
          </div>
          <Button size="sm" variant="ghost-danger" loading={busy} onClick={remove}>
            Remove
          </Button>
        </div>
      ) : (
        <p className="mb-5 text-sm text-fg-subtle">No announcement right now.</p>
      )}

      {/* what visitors will see */}
      {preview && (
        <div className="mb-5 overflow-hidden rounded-lg border border-line">
          <p className="border-b border-line bg-surface-raised px-3 py-1 text-[0.6875rem] uppercase tracking-[0.14em] text-fg-subtle">
            Preview
          </p>
          <div className={cn('flex items-center gap-3 px-4 py-2 text-sm text-fg', BANNER_LOOK[preview.tone] ?? BANNER_LOOK.info)}>
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-fg/10 text-xs text-accent">
              {preview.tone === 'celebrate' ? '✦' : preview.tone === 'warning' ? '!' : 'ℹ'}
            </span>
            <span className="flex-1">
              {preview.text}{' '}
              {preview.link && (
                <span className="font-medium text-accent underline underline-offset-4">{preview.linkLabel || 'Learn more'}</span>
              )}
            </span>
            <span className="text-fg-subtle">✕</span>
          </div>
        </div>
      )}

      <form onSubmit={post} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Input
          label="Message"
          value={form.text}
          onChange={set('text')}
          maxLength={160}
          hint={`${form.text.length}/160`}
          required
          placeholder="New exhibition opens Friday at 7 pm"
        />
        <div className="grid gap-4 *:min-w-0 sm:grid-cols-2">
          <Input label="Link (optional)" value={form.link} onChange={set('link')} placeholder="/exhibitions or https://…" />
          <Input label="Link text" value={form.linkLabel} onChange={set('linkLabel')} maxLength={40} placeholder="See the show" />
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-fg">Look</p>
          <Tabs label="Tone" value={form.tone} onChange={(tone) => setForm((f) => ({ ...f, tone }))} options={TONES} />
        </div>
        <div className="grid gap-4 *:min-w-0 sm:grid-cols-2">
          <Input
            label="Starts (optional)"
            type="datetime-local"
            value={form.startsAt}
            min={toDateTimeLocal(new Date())}
            onChange={set('startsAt')}
            hint="Empty = now"
          />
          <Input
            label="Ends (optional)"
            type="datetime-local"
            value={form.endsAt}
            onChange={set('endsAt')}
            hint="Empty = until removed"
          />
        </div>
        <Button type="submit" loading={busy} disabled={form.text.trim().length < 3}>
          {current ? 'Post (replaces the current one)' : 'Post announcement'}
        </Button>
      </form>
    </Panel>
  );
}

/* ---------- curation ---------- */

function Choice({ selected, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
        selected ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong hover:bg-hover',
        className
      )}
    >
      <span
        className={cn(
          'inline-flex size-4 shrink-0 items-center justify-center rounded-full border',
          selected ? 'border-accent bg-accent' : 'border-line-strong'
        )}
      >
        {selected && <span className="size-1.5 rounded-full bg-accent-fg" />}
      </span>
      {children}
    </button>
  );
}

function CurationCard({ site, onSaved }) {
  const toast = useToast();
  const lots = useAsync((signal) => adminApi.auctions({ status: 'live,scheduled', limit: 50 }, signal), []);
  const artists = useAsync((signal) => adminApi.users({ role: 'artist', limit: 50 }, signal), []);
  const works = useAsync((signal) => adminApi.artworks({ hidden: 'false', limit: 48 }, signal), []);

  const [featured, setFeatured] = useState(site.featured?.active ? site.featured.id : null);
  const [spotlight, setSpotlight] = useState(site.spotlight?.id ?? null);
  const [pinned, setPinned] = useState(site.pinned.filter((w) => !w.hidden).map((w) => w.id));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFeatured(site.featured?.active ? site.featured.id : null);
    setSpotlight(site.spotlight?.id ?? null);
    setPinned(site.pinned.filter((w) => !w.hidden).map((w) => w.id));
  }, [site]);

  const workById = useMemo(
    () => new Map([...(works.data?.items ?? []), ...site.pinned].map((w) => [w.id, w])),
    [works.data, site.pinned]
  );

  const togglePin = (id) =>
    setPinned((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length >= MAX_PINNED ? list : [...list, id]));
  const move = (index, by) =>
    setPinned((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(Math.max(0, Math.min(next.length, index + by)), 0, item);
      return next;
    });

  async function save() {
    setBusy(true);
    try {
      onSaved(
        await adminApi.saveCuration({ featuredAuctionId: featured, spotlightProfileId: spotlight, pinnedArtworkIds: pinned })
      );
      clearSiteCache();
      toast.show({ tone: 'success', title: 'Homepage updated', message: 'Visitors see the change on their next visit.' });
    } catch (err) {
      toast.show({ tone: 'danger', title: errorMessage(err, 'The homepage could not be saved') });
    } finally {
      setBusy(false);
    }
  }

  const artistProfiles = (artists.data?.items ?? []).filter((u) => u.profile);

  return (
    <Panel
      eyebrow="What visitors see first"
      title="Homepage"
      action={
        <div className="flex gap-2">
          <Button as={Link} to={paths.home} variant="ghost" size="sm">
            <Icon name="site" className="size-4" /> View homepage
          </Button>
          <Button size="sm" loading={busy} onClick={save}>
            Save homepage
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 *:min-w-0 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="mb-2 font-display text-xl text-fg">Featured lot</h3>
          <p className="mb-3 text-sm text-fg-muted">
            Shown big in the hero. When it ends, the homepage goes back to the live auction closing soonest.
          </p>
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            <Choice selected={!featured} onClick={() => setFeatured(null)}>
              <span className="text-fg">Automatic</span>
              <span className="text-xs text-fg-subtle">the live lot closing soonest</span>
            </Choice>
            {lots.status === 'loading' && <Skeleton className="h-14 rounded-lg" />}
            {lots.status === 'error' && (
              <LoadError error={lots.error} fallback="Couldn't load the lots." onRetry={lots.reload} />
            )}
            {(lots.data?.items ?? []).map((a) => (
              <Choice key={a.id} selected={featured === a.id} onClick={() => setFeatured(a.id)}>
                <Thumb image={a.image} className="size-9" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-fg">{a.title}</span>
                  {/* the status leads the second line, so the title keeps the whole width on phones */}
                  <span className="block truncate text-xs text-fg-subtle">
                    <span className={cn('font-semibold', a.status === 'live' ? 'text-live' : 'text-info')}>
                      {a.status === 'live' ? 'Live' : 'Upcoming'}
                    </span>
                    {' · '}
                    {a.artist} · {formatPrice(a.currentPrice)}
                  </span>
                </span>
              </Choice>
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <h3 className="mb-2 font-display text-xl text-fg">Artist of the week</h3>
          <p className="mb-3 text-sm text-fg-muted">The spotlight section. Automatic rotates through artists every week.</p>
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            <Choice selected={!spotlight} onClick={() => setSpotlight(null)}>
              <span className="text-fg">Automatic</span>
              <span className="text-xs text-fg-subtle">changes weekly</span>
            </Choice>
            {artists.status === 'loading' && <Skeleton className="h-14 rounded-lg" />}
            {artists.status === 'error' && (
              <LoadError error={artists.error} fallback="Couldn't load the artists." onRetry={artists.reload} />
            )}
            {artistProfiles.map((u) => (
              <Choice key={u.id} selected={spotlight === u.profile.id} onClick={() => setSpotlight(u.profile.id)}>
                <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-fg">{u.name}</span>
                  <span className="block truncate text-xs text-fg-subtle">
                    {u.profile.isVerified && <span className="font-semibold text-accent">Verified · </span>}
                    {u.stats.artworks} work{u.stats.artworks === 1 ? '' : 's'}
                  </span>
                </span>
              </Choice>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-display text-xl text-fg">Pinned to the gallery wall</h3>
            <p className="text-sm text-fg-muted">
              Up to {MAX_PINNED} works hang first on the homepage wall, in this order. The rest follow, newest first.
            </p>
          </div>
          <span className="text-sm tabular-nums text-fg-subtle">
            {pinned.length}/{MAX_PINNED} pinned
          </span>
        </div>

        {pinned.length > 0 && (
          <ol className="mb-4 flex gap-3 overflow-x-auto pb-2">
            {pinned.map((id, index) => {
              const w = workById.get(id);
              return (
                <li key={id} className="w-28 shrink-0">
                  <div className="relative">
                    <Thumb image={w?.image} px={112} className="aspect-square size-full" />
                    <span className="absolute left-1 top-1 inline-flex size-6 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-fg">
                      {index + 1}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-fg">{w?.title ?? 'Artwork'}</p>
                  <div className="mt-1 flex gap-1">
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      className="rounded px-1.5 text-xs text-fg-muted hover:bg-hover disabled:opacity-30"
                      aria-label={`Move ${w?.title ?? 'this artwork'} earlier`}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={index === pinned.length - 1}
                      className="rounded px-1.5 text-xs text-fg-muted hover:bg-hover disabled:opacity-30"
                      aria-label={`Move ${w?.title ?? 'this artwork'} later`}
                    >
                      →
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePin(id)}
                      className="ml-auto rounded px-1.5 text-xs text-danger hover:bg-hover"
                      aria-label={`Unpin ${w?.title ?? 'this artwork'}`}
                    >
                      ✕
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {works.status === 'loading' ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : works.status === 'error' ? (
          <LoadError error={works.error} fallback="Couldn't load the artworks." onRetry={works.reload} />
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">
            {(works.data?.items ?? []).map((w) => {
              const on = pinned.includes(w.id);
              const full = !on && pinned.length >= MAX_PINNED;
              return (
                <li key={w.id}>
                  <button
                    type="button"
                    onClick={() => togglePin(w.id)}
                    disabled={full}
                    aria-pressed={on}
                    title={`${w.title} by ${w.artist}`}
                    className={cn(
                      'group relative block w-full overflow-hidden rounded-md ring-2 transition',
                      on ? 'ring-accent' : 'ring-transparent hover:ring-line-strong',
                      full && 'opacity-40'
                    )}
                  >
                    <Thumb
                      image={w.image}
                      px={160}
                      className="aspect-square size-full !rounded-none !ring-0 transition-transform duration-300 group-hover:scale-105"
                    />
                    {on && (
                      <span className="absolute right-1 top-1 inline-flex size-5 items-center justify-center rounded-full bg-accent text-[0.625rem] font-semibold text-accent-fg">
                        {pinned.indexOf(w.id) + 1}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Panel>
  );
}

/** /admin/homepage — the site-wide announcement banner and the homepage's curated picks. */
export default function AdminHomepagePage() {
  usePageMeta({ title: 'Homepage' });
  const state = useAsync((signal) => adminApi.site(signal), []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Curate"
        title="Homepage & announcement"
        description="Choose what visitors see first, and post a short banner across the site. Every change is kept in the action log."
      />
      {state.status === 'loading' && !state.data ? (
        <div className="space-y-6">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      ) : state.status === 'error' && !state.data ? (
        <LoadError error={state.error} fallback="Couldn't load the site settings." onRetry={state.reload} />
      ) : (
        <>
          <AnnouncementCard site={state.data} onSaved={state.setData} />
          <CurationCard site={state.data} onSaved={state.setData} />
        </>
      )}
    </div>
  );
}
