import { useCallback, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, EmptyState } from '@/components/ui';
import { usePagedList } from '@/hooks/usePagedList';
import { usePageMeta } from '@/hooks/usePageMeta';
import { artworksApi } from '@/features/artworks/api';
import { ArtworkGrid } from '@/features/artworks/ArtworkGrid';
import { SalonPiece } from '@/features/gallery/SalonPiece';
import { QuickView } from '@/features/gallery/QuickView';
import { EXHIBITIONS, exhibitionQuery, findExhibition } from '@/features/exhibitions/exhibitions';
import { responsiveImage } from '@/lib/images';
import { paths } from '@/routes/paths';

export default function ExhibitionPage() {
  const { slug } = useParams();
  const exhibition = findExhibition(slug);

  usePageMeta({ title: exhibition?.title ?? 'Exhibition', description: exhibition?.statement });

  const list = usePagedList(
    (page, signal) =>
      exhibition
        ? artworksApi.list({ ...exhibitionQuery(exhibition), page, limit: 12, sort: 'newest' }, signal)
        : Promise.resolve({ items: [], meta: null }),
    [slug],
    { cacheKey: 'exhibition' }
  );

  const [quickViewIndex, setQuickViewIndex] = useState(null);
  const indexById = useMemo(() => new Map(list.items.map((item, i) => [item.id, i])), [list.items]);
  const { loadMore, status } = list;
  const loadMoreQuietly = useCallback(() => status === 'success' && loadMore(), [status, loadMore]);

  if (!exhibition) {
    return (
      <EmptyState
        as="h1"
        title="This exhibition has closed"
        description="It may have ended or moved. See what's showing now."
        action={
          <Button as={Link} to={paths.exhibitions} variant="outline">
            All exhibitions
          </Button>
        }
      />
    );
  }

  const hero = list.items[0]?.coverImage ?? list.items[0]?.images?.[0];
  const position = EXHIBITIONS.findIndex((e) => e.slug === exhibition.slug);
  const next = EXHIBITIONS[(position + 1) % EXHIBITIONS.length];

  return (
    <div className="space-y-16">
      {/* exhibition poster */}
      <header data-theme="night" className="relative isolate overflow-hidden rounded-3xl border border-line bg-canvas px-6 py-14 text-fg sm:px-12 sm:py-20">
        {hero && (
          <img
            {...responsiveImage(hero, { width: 120 })}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-20 size-full scale-125 object-cover opacity-30 blur-3xl saturate-150"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{ background: `radial-gradient(70% 80% at 0% 100%, ${exhibition.accent}2e, transparent 70%), linear-gradient(to right, rgb(11 11 13 / 0.92), rgb(11 11 13 / 0.6))` }}
        />
        <Link to={paths.exhibitions} className="tap-link text-sm text-fg-muted transition-colors hover:text-fg">
          <span aria-hidden="true">←</span> All exhibitions
        </Link>
        <p className="eyebrow mt-8" style={{ color: exhibition.accent }}>
          Exhibition · {exhibition.kicker}
        </p>
        <h1 className="mt-4 max-w-3xl text-display-xl motion-safe:animate-fade-up">{exhibition.title}</h1>
        <p className="mt-6 max-w-2xl font-display text-xl italic leading-relaxed text-fg-muted motion-safe:animate-fade-up motion-safe:[animation-delay:120ms] sm:text-2xl">
          “{exhibition.statement}”
        </p>
        {list.meta && (
          <p className="mt-8 text-sm tabular-nums text-fg-subtle">
            {list.meta.total} {list.meta.total === 1 ? 'work' : 'works'} · {exhibition.tags.map((t) => `#${t}`).join('  ')}
          </p>
        )}
      </header>

      <ArtworkGrid
        list={list}
        maxColumns={3}
        minColumns={2}
        captionRatio={0.4}
        loadMoreLabel="See more of the show"
        endLabel="End of the exhibition"
        renderItem={(artwork) => (
          <SalonPiece key={artwork.id} artwork={artwork} index={indexById.get(artwork.id) ?? 0} onQuickView={setQuickViewIndex} />
        )}
        emptyState={
          <EmptyState
            title="Coming soon"
            description="The walls for this show are still being hung. Wander the gallery in the meantime."
            action={
              <Button as={Link} to={paths.gallery} variant="secondary">
                Enter the gallery
              </Button>
            }
          />
        }
      />

      {/* walk on to the next room */}
      <Link
        to={paths.exhibition(next.slug)}
        viewTransition
        className="group flex items-center justify-between gap-6 rounded-2xl border border-line p-6 transition-colors hover:border-line-strong sm:p-8"
      >
        <div>
          <p className="eyebrow text-fg-subtle">Next room</p>
          <p className="mt-2 font-display text-3xl">{next.title}</p>
          <p className="text-sm text-fg-muted">{next.kicker}</p>
        </div>
        <span aria-hidden="true" className="text-3xl text-accent transition-transform duration-300 group-hover:translate-x-1">
          →
        </span>
      </Link>

      <QuickView
        items={list.items}
        index={quickViewIndex}
        onClose={() => setQuickViewIndex(null)}
        onNavigate={setQuickViewIndex}
        hasMore={list.hasMore}
        onLoadMore={loadMoreQuietly}
      />
    </div>
  );
}
