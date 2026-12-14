import { Link } from 'react-router';
import { Card } from '@/components/ui';
import { paths } from '@/routes/paths';
import { aspectRatioOf, mediumLabel } from '@/lib/media';
import { ArtworkStatusBadge } from './ArtworkStatusBadge';
import { auctionStatusOf } from './status';
import { SIZES } from '@/lib/images';
import { artLinkProps } from '@/lib/viewTransition';
import { ProgressiveImage } from '@/components/layout/ProgressiveImage';

export function ArtworkCard({ artwork, showArtist = true, actions }) {
  const cover = artwork.coverImage ?? artwork.images?.[0];

  return (
    <Card as="article" interactive className="group overflow-hidden">
      <Link to={paths.artwork(artwork.id)} {...artLinkProps(cover)} data-cursor="View" className="block focus-visible:outline-offset-[-3px]">
        <div className="relative overflow-hidden bg-surface-sunken" style={{ aspectRatio: aspectRatioOf(cover) }}>
          {cover && (
            <ProgressiveImage
              image={cover}
              sizes={SIZES.grid4}
              className="size-full object-cover transition-[transform,opacity] duration-700 ease-gallery group-hover:scale-[1.03]"
            />
          )}
          {artwork.status !== 'available' && (
            <div className="absolute left-3 top-3 rounded-full bg-canvas/85 md:bg-canvas/70 md:backdrop-blur-sm">
              <ArtworkStatusBadge status={artwork.status} auctionStatus={auctionStatusOf(artwork)} />
            </div>
          )}
        </div>
        <div className="p-4">
          <h3 className="text-xl leading-snug">{artwork.title}</h3>
          <div className="mt-1 flex items-center justify-between gap-3 text-sm text-fg-muted">
            <span className="truncate">{showArtist ? artwork.profile?.displayName : null}</span>
            <span className="shrink-0 text-xs text-fg-subtle">{mediumLabel(artwork.medium)}</span>
          </div>
        </div>
      </Link>
      {actions && <div className="flex items-center gap-2 border-t border-line p-3">{actions}</div>}
    </Card>
  );
}
