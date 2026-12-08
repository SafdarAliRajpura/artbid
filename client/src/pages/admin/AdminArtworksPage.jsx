import { useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { useToast } from '@/context/ToastContext';
import { Alert, Badge, Button, LoadMore, Skeleton } from '@/components/ui';
import { formatRelative } from '@/lib/format';
import { responsiveImage } from '@/lib/images';
import { mediumLabel, ARTWORK_STATUS_LABELS } from '@/lib/media';
import { cn } from '@/lib/cn';
import { adminApi } from '@/features/admin/api';
import { ReasonDialog, SearchBox, Tabs, TiltCard } from '@/features/admin/components';
import { Icon } from '@/features/admin/icons';
import { PageHeader, Toolbar, useQueryFilter } from '@/features/admin/listing';
import { Inspect } from '@/features/admin/Inspect';
import { usePanel } from '@/features/admin/panels';

const STATUS_TONE = { available: 'success', in_auction: 'live', sold: 'accent' };

const TABS = [
  { value: '', label: 'All' },
  { value: 'false', label: 'Visible' },
  { value: 'true', label: 'Hidden' },
];

/** /admin/artworks — every artwork; hide one that shouldn't be on the site (and show it again). */
export default function AdminArtworksPage() {
  usePageMeta({ title: 'Artworks' });
  const toast = useToast();
  const [hidden, setHidden] = useQueryFilter('hidden');
  const [q, setQ] = useQueryFilter('q');
  const [target, setTarget] = useState(null);
  const [inspecting, setInspecting] = useState(null); // index into the list
  const { open } = usePanel();
  const list = usePagedList((page, signal) => adminApi.artworks({ hidden, q, page, limit: 24 }, signal), [hidden, q]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Moderate"
        title="Artworks"
        description="Hide an artwork that breaks the rules (copied work, offensive content). It disappears from every public page and can't be auctioned; its artist still sees it, with your reason."
      />
      <Toolbar>
        <Tabs
          label="Filter"
          value={hidden}
          onChange={setHidden}
          options={TABS.map((t) => ({ ...t, count: t.value === 'true' ? (list.meta?.hidden ?? undefined) : undefined }))}
        />
        <SearchBox value={q} onChange={setQ} placeholder="Search by title" label="Search artworks" />
      </Toolbar>

      {list.status === 'loading' && !list.items.length ? (
        <div className="grid gap-4 *:min-w-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
          ))}
        </div>
      ) : list.status === 'error' && !list.items.length ? (
        <Alert>{list.error?.message || "Couldn't load the artworks."}</Alert>
      ) : !list.items.length ? (
        <p className="rounded-xl border border-dashed border-line-strong px-6 py-14 text-center text-fg-muted">
          No artworks match.
        </p>
      ) : (
        <>
          <ul className="grid gap-4 *:min-w-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-reveal-stagger>
            {list.items.map((w) => (
              <li key={w.id}>
                <TiltCard padded={false}>
                  <button
                    type="button"
                    onClick={() => setInspecting(list.items.indexOf(w))}
                    aria-label={`Inspect ${w.title}`}
                    className="relative block aspect-[4/3] w-full overflow-hidden rounded-t-xl bg-hover"
                  >
                    {w.image && (
                      <img
                        {...responsiveImage(w.image, { width: 360 })}
                        alt=""
                        loading="lazy"
                        className={cn(
                          'size-full object-cover transition-[filter,transform] duration-500 group-hover:scale-105',
                          w.hidden && 'blur-[2px] grayscale'
                        )}
                      />
                    )}
                    {w.hidden && (
                      <span className="absolute inset-0 grid place-items-center bg-canvas/40">
                        <Badge tone="warning">
                          <Icon name="eyeOff" className="size-3.5" /> Hidden
                        </Badge>
                      </span>
                    )}
                  </button>
                  <div className="space-y-2 p-4">
                    <div>
                      {w.hidden ? (
                        <p className="truncate text-fg">{w.title}</p>
                      ) : (
                        <Link to={paths.artwork(w.id)} className="block truncate text-fg hover:text-accent">
                          {w.title}
                        </Link>
                      )}
                      <p className="truncate text-xs text-fg-subtle">{w.artist}</p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
                        {mediumLabel(w.medium)}
                        <Badge tone={STATUS_TONE[w.status] ?? 'neutral'}>{ARTWORK_STATUS_LABELS[w.status] ?? w.status}</Badge>
                      </p>
                    </div>
                    {w.hidden && w.hiddenReason && (
                      <p className="line-clamp-2 text-xs text-warning" title={w.hiddenReason}>
                        {w.hiddenReason} · {formatRelative(w.hiddenAt)}
                      </p>
                    )}
                    <Button size="sm" variant={w.hidden ? 'outline' : 'ghost-danger'} onClick={() => setTarget(w)}>
                      <Icon name={w.hidden ? 'eye' : 'eyeOff'} className="size-4" />
                      {w.hidden ? 'Show again' : 'Hide'}
                    </Button>
                  </div>
                </TiltCard>
              </li>
            ))}
          </ul>
          <LoadMore list={list} />
        </>
      )}

      <Inspect
        items={list.items}
        index={inspecting}
        onIndex={setInspecting}
        onClose={() => setInspecting(null)}
        onToggleHidden={(w) => setTarget(w)}
        onArtist={(w) => {
          setInspecting(null);
          open('user', w.artistId);
        }}
      />

      <ReasonDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        tone={target?.hidden ? 'primary' : 'danger'}
        title={target?.hidden ? `Show "${target?.title}" again?` : `Hide "${target?.title}"?`}
        description={
          target?.hidden
            ? 'It comes back on every public page, and its artist can auction it again.'
            : "It disappears from the gallery, the artist's page and search. If it's in a scheduled or live auction, cancel that first."
        }
        reasonHint="Sent to the artist and kept in the action log."
        confirmLabel={target?.hidden ? 'Show again' : 'Hide artwork'}
        onConfirm={async ({ reason }) => {
          const result = await adminApi.setArtworkHidden(target.id, !target.hidden, reason);
          list.updateItem(target.id, (item) => ({
            ...item,
            hidden: result.hidden,
            hiddenReason: result.hiddenReason,
            hiddenAt: new Date().toISOString(),
          }));
          toast.show({
            tone: 'success',
            title: result.hidden ? 'Artwork hidden' : 'Artwork visible again',
            message: 'The artist has been told.',
          });
        }}
      />
    </div>
  );
}
