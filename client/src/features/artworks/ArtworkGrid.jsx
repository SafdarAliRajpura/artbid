import { Alert, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { MasonryGrid } from '@/components/layout/MasonryGrid';
import { artworkRatio } from '@/lib/media';
import { ArtworkCard } from './ArtworkCard';

const SKELETON_RATIOS = ['4/5', '1/1', '3/4', '4/3', '4/5', '3/4', '1/1', '4/5'];

/** Placeholder tiles in the same columns the loaded grid will use, so nothing jumps when it arrives. */
function ArtworkGridSkeleton({ maxColumns, minColumns = 1 }) {
  return (
    <div
      className={cn(
        'grid',
        // Two columns from the first paint on phones when the real grid keeps two (with its tighter gutter)
        minColumns > 1 ? 'grid-cols-2 gap-3 sm:gap-6' : 'gap-6 sm:grid-cols-2',
        maxColumns >= 4 ? 'lg:grid-cols-3 xl:grid-cols-4' : 'lg:grid-cols-3'
      )}
      aria-hidden="true"
    >
      {SKELETON_RATIOS.slice(0, maxColumns * 2).map((ratio, i) => (
        <Card key={i} size="sm" bleed flat className="overflow-hidden">
          <Skeleton className="w-full rounded-none" style={{ aspectRatio: ratio }} />
          <div className="space-y-2 p-4">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </Card>
      ))}
    </div>
  );
}

/** Masonry + loading/empty/error/load-more states for a usePagedList() result. */
export function ArtworkGrid({
  list,
  emptyState,
  renderActions,
  renderItem,
  showArtist = true,
  maxColumns = 4,
  minColumns,
  captionRatio,
  loadMoreLabel = 'Load more',
  endLabel = 'End of the collection',
}) {
  if (list.status === 'loading') return <ArtworkGridSkeleton maxColumns={maxColumns} minColumns={minColumns} />;

  if (list.status === 'error' && !list.items.length) {
    return (
      <EmptyState
        title="We couldn't load these artworks"
        description={list.error?.message}
        action={
          <Button variant="outline" onClick={list.reload}>
            Try again
          </Button>
        }
      />
    );
  }

  if (!list.items.length) return emptyState;

  return (
    <>
      <MasonryGrid
        items={list.items}
        maxColumns={maxColumns}
        getRatio={artworkRatio}
        captionRatio={captionRatio}
        minColumns={minColumns}
        renderItem={
          renderItem ??
          ((artwork) => (
            <ArtworkCard
              key={artwork.id}
              artwork={artwork}
              showArtist={showArtist}
              actions={renderActions?.(artwork)}
            />
          ))
        }
      />

      <div className="mt-12 flex flex-col items-center gap-3">
        {list.status === 'error' && <Alert>{list.error?.message || 'Could not load more artworks.'}</Alert>}
        {list.hasMore ? (
          <Button variant="secondary" onClick={list.loadMore} loading={list.status === 'loading-more'}>
            {loadMoreLabel}
          </Button>
        ) : (
          <p className="eyebrow text-fg-subtle">{endLabel}</p>
        )}
      </div>
    </>
  );
}
