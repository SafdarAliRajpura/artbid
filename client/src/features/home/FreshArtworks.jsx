import { Link } from 'react-router';
import { Button, SectionHeading, Skeleton } from '@/components/ui';
import { MasonryGrid } from '@/components/layout/MasonryGrid';
import { ArtworkCard } from '@/features/artworks/ArtworkCard';
import { artworkRatio } from '@/lib/media';
import { paths } from '@/routes/paths';

const SKELETON_RATIOS = ['4/5', '1/1', '3/4', '4/3'];

export function FreshArtworks({ loading, artworks }) {
  if (!loading && !artworks.length) return null;

  return (
    <section className="reveal space-y-8">
      <SectionHeading
        eyebrow="Just added"
        title="Fresh in the gallery"
        action={
          <Button as={Link} to={paths.gallery} variant="ghost" className="max-sm:-ml-5 sm:-mr-5">
            Browse the gallery <span aria-hidden="true">→</span>
          </Button>
        }
      />
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
          {SKELETON_RATIOS.map((ratio) => (
            <Skeleton key={ratio} className="w-full rounded-xl" style={{ aspectRatio: ratio }} />
          ))}
        </div>
      ) : (
        <MasonryGrid
          items={artworks}
          maxColumns={4}
          getRatio={artworkRatio}
          renderItem={(artwork) => <ArtworkCard key={artwork.id} artwork={artwork} />}
        />
      )}
    </section>
  );
}
