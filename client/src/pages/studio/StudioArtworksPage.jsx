import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { usePagedList } from '@/hooks/usePagedList';
import { artistsApi } from '@/features/artists/api';
import { artworksApi } from '@/features/artworks/api';
import { ArtworkGrid } from '@/features/artworks/ArtworkGrid';
import { canDeleteArtwork } from '@/features/artworks/status';
import { Button, Chip, ConfirmDialog, EmptyState, PageHeader } from '@/components/ui';
import { paths } from '@/routes/paths';

const FILTERS = [
  { id: 'all', label: 'All', status: undefined, empty: ['Your studio is empty', 'Upload your first artwork. You can schedule an auction for it right after.'] },
  { id: 'available', label: 'Available', status: 'available', empty: ['Nothing waiting for an auction', 'Works you upload, or that come back unsold, show here.'] },
  { id: 'in_auction', label: 'In auction', status: 'in_auction', empty: ['Nothing on the block', 'Put an available work up for auction to see it here.'] },
  { id: 'sold', label: 'Sold', status: 'sold', empty: ['No sales yet', 'Works collectors have bought show here.'] },
];

/** The artist's works, by where each stands, with edit, auction and delete on every card. */
export default function StudioArtworksPage() {
  const { artistProfile } = useAuth();
  const slug = artistProfile?.slug;
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.id === params.get('status')) ?? FILTERS[0];

  const works = usePagedList(
    (page, signal) =>
      slug
        ? artistsApi.artworks(slug, { page, limit: 12, ...(filter.status && { status: filter.status }) }, signal)
        : Promise.resolve({ items: [], meta: null }),
    [slug, filter.id]
  );

  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');

  async function confirmDelete() {
    setBusy(true);
    setDialogError('');
    try {
      await artworksApi.remove(pendingDelete.id);
      works.removeItem(pendingDelete.id);
      setPendingDelete(null);
    } catch (err) {
      setDialogError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Artist dashboard"
        title="Artworks"
        description="Everything you've uploaded. Edit a piece, put it up for auction, or remove one that hasn't been auctioned yet."
        action={
          <Button as={Link} to={paths.studioNewArtwork}>
            Upload artwork
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show artworks">
        {FILTERS.map((f) => (
          <Chip
            key={f.id}
            active={f.id === filter.id}
            aria-pressed={f.id === filter.id}
            onClick={() => setParams(f.id === 'all' ? {} : { status: f.id }, { replace: true })}
          >
            {f.label}
          </Chip>
        ))}
      </div>

      {/* the cards' titles are h3s; this keeps the outline in order for screen readers */}
      <h2 className="sr-only">{filter.id === 'all' ? 'Your artworks' : `${filter.label} artworks`}</h2>
      <ArtworkGrid
        list={works}
        showArtist={false}
        maxColumns={3}
        renderActions={(artwork) => (
          <>
            {artwork.hidden && (
              <p className="w-full rounded-md bg-warning/10 px-2.5 py-1.5 text-xs text-warning">
                Hidden by ArtBid{artwork.hiddenReason ? `: ${artwork.hiddenReason}` : ''}.{' '}
                <Link to={paths.contact} className="underline underline-offset-2">
                  Contact us
                </Link>
              </p>
            )}
            {artwork.status !== 'sold' && (
              <Button as={Link} to={paths.studioEditArtwork(artwork.id)} size="sm" variant="secondary">
                Edit
              </Button>
            )}
            {artwork.status === 'available' && !artwork.hidden && (
              <Button as={Link} to={`${paths.studioNewAuction}?artwork=${artwork.id}`} size="sm" variant="outline">
                Auction
              </Button>
            )}
            {canDeleteArtwork(artwork) && (
              <Button size="sm" variant="ghost-danger" className="ml-auto" onClick={() => setPendingDelete(artwork)}>
                Delete
              </Button>
            )}
          </>
        )}
        emptyState={
          <EmptyState
            as="h2"
            title={filter.empty[0]}
            description={filter.empty[1]}
            action={
              filter.id === 'all' ? (
                <Button as={Link} to={paths.studioNewArtwork}>
                  Upload your first artwork
                </Button>
              ) : undefined
            }
          />
        }
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => {
          setPendingDelete(null);
          setDialogError('');
        }}
        onConfirm={confirmDelete}
        loading={busy}
        error={dialogError}
        title="Delete this artwork?"
        description={pendingDelete ? `"${pendingDelete.title}" and its images will be permanently removed.` : ''}
        confirmLabel="Delete permanently"
      />
    </div>
  );
}
