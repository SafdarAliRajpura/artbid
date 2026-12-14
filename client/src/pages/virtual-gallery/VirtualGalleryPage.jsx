import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button, EmptyState } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { artworksApi } from '@/features/artworks/api';
import { ArtworkStatusBadge } from '@/features/artworks/ArtworkStatusBadge';
import { auctionStatusOf, isUpcomingLot } from '@/features/artworks/status';
import { GalleryScene, webglAvailable } from '@/features/virtual-gallery/GalleryScene';
import { mediumLabel } from '@/lib/media';
import { paths } from '@/routes/paths';

const ROOM_SIZE = 12;

/**
 * "Enter the 3D gallery": a WebGL walk-through hall with the newest works hung under
 * spotlights. three.js is only downloaded on this page (route-level code splitting).
 */
export default function VirtualGalleryPage() {
  usePageMeta({ title: '3D gallery', description: 'Walk through a 3D gallery of original art on ArtBid.' });
  const reducedMotion = usePrefersReducedMotion();
  const [supported] = useState(webglAvailable);
  const works = useAsync((signal) => artworksApi.list({ sort: 'newest', limit: ROOM_SIZE }, signal), []);
  const artworks = works.data?.items ?? [];

  const roomRef = useRef(null);
  const sceneRef = useRef(null);
  const [progress, setProgress] = useState({ loaded: 0, total: 0 });
  const [selected, setSelected] = useState(-1);
  const [hovered, setHovered] = useState(-1);

  useEffect(() => {
    if (!supported || !artworks.length || !roomRef.current) return undefined;
    const scene = new GalleryScene(roomRef.current, {
      artworks,
      reducedMotion,
      onSelect: setSelected,
      onHover: setHovered,
      onProgress: (loaded, total) => setProgress({ loaded, total }),
    });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
    // Rebuild only when the hung works change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported, works.data, reducedMotion]);

  const goTo = (index) => {
    const next = (index + artworks.length) % artworks.length;
    setSelected(next);
    sceneRef.current?.flyTo(next);
  };

  if (!supported) {
    return (
      <EmptyState
        as="h1"
        title="Your browser can't open the 3D gallery"
        description="It needs WebGL, which is turned off or unavailable here. The 3D wall on the homepage and the gallery work everywhere."
        action={
          <Button as={Link} to={paths.gallery} variant="outline">
            Browse the gallery
          </Button>
        }
      />
    );
  }

  const art = artworks[selected];
  const hoverArt = artworks[hovered];
  const loading = works.status === 'loading' || (progress.total > 0 && progress.loaded < progress.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-accent">Step inside</p>
          <h1 className="mt-2 text-display-md">The 3D gallery</h1>
        </div>
        <p className="text-sm text-fg-subtle">
          <span className="pointer-coarse:hidden">Drag to look around · Scroll or W A S D to walk · Click a frame to step closer</span>
          <span className="hidden pointer-coarse:inline">Drag to look around · Tap a frame to step closer</span>
        </p>
      </div>

      <div
        data-theme="night"
        className="relative overflow-hidden rounded-3xl border border-line bg-canvas"
        style={{ height: 'max(32rem, calc(100dvh - 15rem))' }}
      >
        <div
          ref={roomRef}
          tabIndex={0}
          role="application"
          aria-label="3D gallery hall. Use W A S D or the arrow keys to walk, and the buttons below to move between artworks."
          className="absolute inset-0 focus-visible:outline-offset-[-4px]"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setSelected(-1);
          }}
        />

        {/* loading veil */}
        {loading && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-canvas/80">
            <div className="text-center">
              <p className="eyebrow text-accent">Hanging the collection</p>
              <div className="mx-auto mt-4 h-px w-48 overflow-hidden bg-white/10">
                <div
                  className="h-full bg-accent transition-[width] duration-300"
                  style={{ width: progress.total ? `${(progress.loaded / progress.total) * 100}%` : '15%' }}
                />
              </div>
            </div>
          </div>
        )}

        {works.status === 'error' && (
          <div className="absolute inset-0 grid place-items-center p-6">
            <EmptyState
              title="The gallery lights are off"
              description={works.error.message}
              action={
                <Button variant="outline" onClick={works.reload}>
                  Try again
                </Button>
              }
            />
          </div>
        )}

        {works.status === 'success' && !artworks.length && (
          <div className="absolute inset-0 grid place-items-center p-6">
            <EmptyState
              title="The hall is empty for now"
              description="No works are hanging yet. New pieces appear here as soon as artists add them."
              action={
                <Button as={Link} to={paths.auctions} variant="outline">
                  See auctions
                </Button>
              }
            />
          </div>
        )}

        {/* hover hint */}
        {hoverArt && selected !== hovered && (
          <p className="pointer-events-none absolute left-1/2 top-5 -translate-x-1/2 rounded-full bg-black/55 px-4 py-1.5 text-sm text-white backdrop-blur-md">
            {hoverArt.title} · click to step closer
          </p>
        )}

        {/* info card for the piece you're standing at */}
        {art ? (
          <div className="absolute inset-x-4 bottom-4 flex flex-col gap-4 rounded-2xl border border-line-strong bg-canvas/85 p-5 backdrop-blur-md sm:inset-x-auto sm:left-6 sm:w-[23rem]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow text-fg-subtle">
                  {selected + 1} / {artworks.length} · {mediumLabel(art.medium)}
                </p>
                <p className="mt-1 truncate font-display text-2xl">{art.title}</p>
                <p className="truncate text-sm text-fg-muted">by {art.profile?.displayName}</p>
              </div>
              {art.status !== 'available' && <ArtworkStatusBadge status={art.status} auctionStatus={auctionStatusOf(art)} />}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => goTo(selected - 1)} aria-label="Walk to the previous artwork">
                ←
              </Button>
              <Button variant="secondary" size="sm" onClick={() => goTo(selected + 1)} aria-label="Walk to the next artwork">
                →
              </Button>
              <Button as={Link} to={paths.artwork(art.id)} size="sm" className="ml-auto">
                {art.status === 'in_auction' && !isUpcomingLot(art) ? 'View & bid' : 'View artwork'}
              </Button>
            </div>
          </div>
        ) : (
          !loading &&
          artworks.length > 0 && (
            <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
              <Button size="sm" onClick={() => goTo(0)}>
                Start the tour <span aria-hidden="true">→</span>
              </Button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
