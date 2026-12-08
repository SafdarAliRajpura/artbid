import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, EmptyState } from '@/components/ui';
import { usePagedList } from '@/hooks/usePagedList';
import { useAsync } from '@/hooks/useAsync';
import { isCanceled } from '@/lib/api';
import { artworksApi } from '@/features/artworks/api';
import { artistsApi } from '@/features/artists/api';
import { auctionsApi } from '@/features/auctions/api';
import { ArtworkGrid } from '@/features/artworks/ArtworkGrid';
import { GallerySpotlight } from '@/features/gallery/GallerySpotlight';
import { GalleryToolbar } from '@/features/gallery/GalleryToolbar';
import { SalonPiece } from '@/features/gallery/SalonPiece';
import { QuickView } from '@/features/gallery/QuickView';
import { SPOTLIGHT_QUERIES, galleryListQuery } from '@/features/gallery/queries';
import { AskTheGallery } from '@/features/ai/AskTheGallery';
import { aiApi } from '@/features/ai/api';
import { matchLine } from '@/features/ai/askMath';
import { useAiEnabled } from '@/features/ai/useAiEnabled';

/** A failed side request shouldn't break the page; aborted ones must still reject so useAsync ignores them. */
const orNull = (request) =>
  request.catch((error) => {
    if (isCanceled(error)) throw error;
    return null;
  });

function loadSpotlight(signal) {
  return Promise.all([
    orNull(auctionsApi.list(SPOTLIGHT_QUERIES.live, signal)),
    orNull(auctionsApi.list(SPOTLIGHT_QUERIES.scheduled, signal)),
    orNull(artworksApi.list(SPOTLIGHT_QUERIES.works, signal)),
    orNull(artistsApi.list(SPOTLIGHT_QUERIES.artists, signal)),
  ]).then(([live, upcoming, works, artists]) => ({
    auction: live?.items[0] ?? upcoming?.items[0] ?? null,
    stats: {
      works: works?.meta?.total,
      artists: artists?.meta?.total,
      live: live?.meta?.total,
    },
  }));
}

export default function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const values = {
    q: params.get('q') ?? '',
    medium: params.get('medium') ?? '',
    status: params.get('status') ?? '',
    sort: params.get('sort') ?? 'newest',
  };
  // "Ask the gallery": a question in plain words, answered by the AI instead of the filters
  const ai = useAiEnabled();
  const ask = ai ? (params.get('ask') ?? '').trim() : '';

  const setParam = (key, value) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true }
    );

  const clearFilters = () =>
    setParams(
      (current) => {
        const next = new URLSearchParams();
        if (current.get('sort')) next.set('sort', current.get('sort'));
        return next;
      },
      { replace: true }
    );

  const list = usePagedList(
    (page, signal) =>
      artworksApi.list(
        galleryListQuery({ page, sort: values.sort, q: values.q, medium: values.medium, status: values.status }),
        signal
      ),
    [values.q, values.medium, values.status, values.sort],
    { cacheKey: 'gallery' }
  );

  const answer = useAsync((signal) => (ask ? aiApi.search(ask, signal) : Promise.resolve(null)), [ask]);
  const answered = useMemo(
    () => ({
      status: answer.status,
      items: answer.data?.items ?? [],
      meta: { total: answer.data?.total ?? 0 },
      error: answer.error,
      hasMore: false,
      loadMore: () => {},
      reload: answer.reload,
    }),
    [answer.status, answer.data, answer.error, answer.reload]
  );
  const setAsk = (q) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (q) next.set('ask', q);
        else next.delete('ask');
        return next;
      },
      { replace: false }
    );
  const shown = ask ? answered : list;

  const spotlight = useAsync(loadSpotlight, []);
  // only rooms with something in them; if the request fails, show them all
  const rooms = useAsync((signal) => orNull(artworksApi.mediums(signal)), []);
  const mediums = rooms.status === 'loading' ? [] : (rooms.data?.map((r) => r.medium) ?? null);
  const [quickViewIndex, setQuickViewIndex] = useState(null);

  const indexById = useMemo(() => new Map(shown.items.map((item, i) => [item.id, i])), [shown.items]);
  const closeQuickView = useCallback(() => setQuickViewIndex(null), []);
  const { loadMore, status: listStatus } = list;
  const loadMoreQuietly = useCallback(() => {
    if (listStatus === 'success') loadMore();
  }, [listStatus, loadMore]);

  const hasFilters = Boolean(values.q || values.medium || values.status);
  const spotlightData = spotlight.data;

  return (
    <div className="space-y-10 sm:space-y-12">
      <GallerySpotlight
        loading={spotlight.status === 'loading'}
        auction={spotlightData?.auction}
        artwork={spotlightData?.auction ? null : list.items[0]}
        stats={spotlightData?.stats}
      />

      {ai && <AskTheGallery ask={ask} result={answer} onAsk={setAsk} onClear={() => setAsk('')} />}

      {!ask && (
        <GalleryToolbar
          values={values}
          onChange={setParam}
          total={list.meta?.total}
          onClear={clearFilters}
          mediums={mediums}
        />
      )}

      <ArtworkGrid
        list={shown}
        maxColumns={3}
        minColumns={2}
        captionRatio={0.4}
        loadMoreLabel={list.meta ? `Show more works (${list.items.length} of ${list.meta.total})` : 'Show more works'}
        endLabel={ask ? 'Ask again to see other works' : "You've seen the whole collection"}
        renderItem={(artwork) => (
          <SalonPiece
            key={artwork.id}
            artwork={artwork}
            index={indexById.get(artwork.id) ?? 0}
            onQuickView={setQuickViewIndex}
            note={ask ? matchLine(artwork.match) : undefined}
          />
        )}
        emptyState={
          ask ? (
            <EmptyState
              title="Nothing in the gallery fits that yet"
              description="Try fewer details, another colour or a wider price."
              action={
                <Button variant="outline" onClick={() => setAsk('')}>
                  Back to the whole gallery
                </Button>
              }
            />
          ) : (
            <EmptyState
              title={hasFilters ? 'No works in this room yet' : 'The walls are still bare'}
              description={
                hasFilters
                  ? 'Try another room, status or search term.'
                  : 'Artworks will appear here as artists upload them.'
              }
              action={
                hasFilters && (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear filters
                  </Button>
                )
              }
            />
          )
        }
      />

      <QuickView
        items={shown.items}
        index={quickViewIndex}
        onClose={closeQuickView}
        onNavigate={setQuickViewIndex}
        hasMore={shown.hasMore}
        onLoadMore={loadMoreQuietly}
      />
    </div>
  );
}
