import { useSearchParams } from 'react-router';
import { Button, EmptyState, SectionHeading } from '@/components/ui';
import { usePagedList } from '@/hooks/usePagedList';
import { artworksApi } from '@/features/artworks/api';
import { ArtworkFilters } from '@/features/artworks/ArtworkFilters';
import { ArtworkGrid } from '@/features/artworks/ArtworkGrid';

export default function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const values = {
    q: params.get('q') ?? '',
    medium: params.get('medium') ?? '',
    status: params.get('status') ?? '',
    sort: params.get('sort') ?? 'newest',
  };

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

  const list = usePagedList(
    (page, signal) =>
      artworksApi.list(
        {
          page,
          limit: 12,
          sort: values.sort,
          q: values.q.trim() || undefined,
          medium: values.medium || undefined,
          status: values.status || undefined,
        },
        signal
      ),
    [values.q, values.medium, values.status, values.sort]
  );

  const hasFilters = Boolean(values.q || values.medium || values.status);

  return (
    <div className="space-y-10">
      <SectionHeading
        as="h1"
        eyebrow="The gallery"
        title="Original works, one of one"
        description="Every piece on ArtBid, from live auction lots to works waiting for their moment."
      />

      <ArtworkFilters values={values} onChange={setParam} total={list.meta?.total} />

      <ArtworkGrid
        list={list}
        emptyState={
          <EmptyState
            title={hasFilters ? 'Nothing matches those filters' : 'The walls are still bare'}
            description={hasFilters ? 'Try another medium, status or search term.' : 'Artworks will appear here as artists upload them.'}
            action={
              hasFilters && (
                <Button variant="outline" onClick={() => setParams({}, { replace: true })}>
                  Clear filters
                </Button>
              )
            }
          />
        }
      />
    </div>
  );
}
