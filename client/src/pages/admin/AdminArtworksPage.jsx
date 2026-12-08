import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/cn';
import { adminApi } from '@/features/admin/api';
import { artworkPlaques } from '@/features/admin/adminMath';
import { ReasonDialog, SearchBox } from '@/features/admin/components';
import { GalleryWall } from '@/features/admin/GalleryWall';
import { Plaque } from '@/features/admin/HousePlaques';
import { PageHeader, Toolbar, useQueryFilter } from '@/features/admin/listing';
import { Inspect } from '@/features/admin/Inspect';
import { usePanel } from '@/features/admin/panels';

/** Each plaque is a preset of the filters; clicking the one that's on clears them. */
const PLAQUE_FILTERS = {
  onShow: { hidden: 'false' },
  inAuction: { status: 'in_auction' },
  sold: { status: 'sold' },
  hidden: { hidden: 'true' },
};
const FILTER_KEYS = ['hidden', 'status'];

/** /admin/artworks — every artwork, hung on a gallery wall; hide one that shouldn't be on the site (and show it again). */
export default function AdminArtworksPage() {
  usePageMeta({ title: 'Artworks' });
  const toast = useToast();
  const [hidden] = useQueryFilter('hidden');
  const [status] = useQueryFilter('status');
  const [q, setQ] = useQueryFilter('q');
  const [, setParams] = useSearchParams();
  const pressed = Object.keys(PLAQUE_FILTERS).find((key) =>
    FILTER_KEYS.every((k) => (PLAQUE_FILTERS[key][k] ?? '') === ({ hidden, status }[k] ?? ''))
  );
  const choosePlaque = (key) =>
    setParams(
      (current) => {
        const out = new URLSearchParams(current);
        FILTER_KEYS.forEach((k) => out.delete(k));
        if (key !== pressed) Object.entries(PLAQUE_FILTERS[key]).forEach(([k, v]) => out.set(k, v));
        return out;
      },
      { replace: true }
    );
  const [target, setTarget] = useState(null);
  const [inspecting, setInspecting] = useState(null); // index into the list
  const { open } = usePanel();
  const list = usePagedList(
    (page, signal) => adminApi.artworks({ hidden, status, q, page, limit: 24 }, signal),
    [hidden, status, q]
  );
  const counts = list.meta?.counts;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Moderate"
        title="Artworks"
        description="Every work on ArtBid, hung on the wall. Hide one that breaks the rules (copied work, offensive content): it disappears from every public page and can't be auctioned, and its artist still sees it, with your reason."
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" data-reveal-stagger>
        {artworkPlaques(counts).map((p) => (
          <Plaque
            key={p.key}
            as="button"
            type="button"
            aria-pressed={pressed === p.key}
            onClick={() => choosePlaque(p.key)}
            icon={p.icon}
            value={counts ? p.value : null}
            label={p.label}
            context={counts ? p.context : ' '}
            attention={counts ? p.attention : false}
            className={cn(pressed === p.key && 'border-accent/60 shadow-glow')}
          />
        ))}
      </div>
      <Toolbar>
        <p className="text-sm text-fg-muted">
          {pressed
            ? `${artworkPlaques(counts).find((p) => p.key === pressed).label} · click the plaque again for everything`
            : 'Every artwork, newest first'}
        </p>
        <SearchBox value={q} onChange={setQ} placeholder="Search by title" label="Search artworks" />
      </Toolbar>

      <GalleryWall
        list={list}
        empty="No artworks match."
        onInspect={setInspecting}
        onArtist={(w) => open('user', w.artistId)}
        onLot={(id) => open('auction', id)}
        onToggleHidden={setTarget}
      />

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
