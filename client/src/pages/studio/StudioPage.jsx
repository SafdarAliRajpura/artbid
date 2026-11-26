import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { usePagedList } from '@/hooks/usePagedList';
import { artistsApi } from '@/features/artists/api';
import { artworksApi } from '@/features/artworks/api';
import { auctionsApi } from '@/features/auctions/api';
import { ArtworkGrid } from '@/features/artworks/ArtworkGrid';
import { StudioAuctionList } from '@/features/auctions/StudioAuctionList';
import { Button, Card, ConfirmDialog, EmptyState, SectionHeading, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';

export default function StudioPage() {
  const { user, artistProfile } = useAuth();
  const slug = artistProfile?.slug;

  const profile = useAsync((signal) => artistsApi.me(signal), []);
  const auctions = useAsync(
    (signal) =>
      auctionsApi.list({ artist: user.id, status: 'scheduled,live,ended,cancelled', sort: 'newest', limit: 48 }, signal),
    [user.id]
  );
  const works = usePagedList(
    (page, signal) =>
      slug ? artistsApi.artworks(slug, { page, limit: 12 }, signal) : Promise.resolve({ items: [], meta: null }),
    [slug]
  );

  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingCancel, setPendingCancel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');

  const refreshAll = () => {
    profile.reload();
    auctions.reload();
    works.reload();
  };

  async function confirmDelete() {
    setBusy(true);
    setDialogError('');
    try {
      await artworksApi.remove(pendingDelete.id);
      works.removeItem(pendingDelete.id);
      profile.reload();
      setPendingDelete(null);
    } catch (err) {
      setDialogError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmCancel() {
    setBusy(true);
    setDialogError('');
    try {
      await auctionsApi.cancel(pendingCancel.id);
      setPendingCancel(null);
      refreshAll();
    } catch (err) {
      setDialogError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const closeDialogs = () => {
    setPendingDelete(null);
    setPendingCancel(null);
    setDialogError('');
  };

  const stats = profile.data?.stats;
  const auctionItems = auctions.data?.items ?? [];

  return (
    <div className="space-y-14">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="motion-safe:animate-fade-up">
          <p className="eyebrow text-accent">Your studio</p>
          <h1 className="mt-3 text-display-lg">Welcome back, {user.name.split(' ')[0]}</h1>
          <p className="mt-2 max-w-xl text-fg-muted">
            Upload new work, keep your profile fresh and put pieces under the hammer.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button as={Link} to={paths.studioNewArtwork}>
            Upload artwork
          </Button>
          <Button as={Link} to={paths.studioNewAuction} variant="outline">
            New auction
          </Button>
          <Button as={Link} to={paths.studioProfile} variant="secondary">
            Edit profile
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          ['Artworks', stats?.artworks],
          ['Sold', stats?.sold],
          ['Live auctions', stats?.liveAuctions],
        ].map(([label, value]) => (
          <Card key={label} className="p-4 sm:p-5">
            <dt className="eyebrow text-fg-subtle">{label}</dt>
            <dd className="mt-2 font-sans text-3xl font-semibold tabular-nums">
              {value ?? (profile.status === 'error' ? <span className="text-fg-subtle">—</span> : <Skeleton className="h-9 w-12" />)}
            </dd>
          </Card>
        ))}
      </dl>

      <section className="space-y-6">
        <SectionHeading title="Your auctions" />
        {auctions.status === 'loading' ? (
          <Skeleton className="h-40 w-full rounded-xl" />
        ) : auctions.status === 'error' ? (
          <EmptyState
            title="We couldn't load your auctions"
            description={auctions.error.message}
            action={<Button variant="outline" onClick={auctions.reload}>Try again</Button>}
          />
        ) : auctionItems.length ? (
          <StudioAuctionList auctions={auctionItems} onCancel={setPendingCancel} />
        ) : (
          <EmptyState
            title="No auctions yet"
            description="Pick an available artwork and set a starting price. It takes under a minute."
            action={<Button as={Link} to={paths.studioNewAuction}>Create your first auction</Button>}
          />
        )}
      </section>

      <section className="space-y-8">
        <SectionHeading
          title="Your artworks"
          action={
            slug && (
              <Button as={Link} to={paths.artist(slug)} variant="ghost">
                View public profile →
              </Button>
            )
          }
        />
        <ArtworkGrid
          list={works}
          showArtist={false}
          maxColumns={3}
          renderActions={(artwork) => (
            <>
              {artwork.status !== 'sold' && (
                <Button as={Link} to={paths.studioEditArtwork(artwork.id)} size="sm" variant="secondary">
                  Edit
                </Button>
              )}
              {artwork.status === 'available' && (
                <Button as={Link} to={`${paths.studioNewAuction}?artwork=${artwork.id}`} size="sm" variant="outline">
                  Auction
                </Button>
              )}
              {artwork.status === 'available' && (
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setPendingDelete(artwork)}>
                  Delete
                </Button>
              )}
            </>
          )}
          emptyState={
            <EmptyState
              title="Your studio is empty"
              description="Upload your first artwork. You can schedule an auction for it right after."
              action={<Button as={Link} to={paths.studioNewArtwork}>Upload your first artwork</Button>}
            />
          }
        />
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={closeDialogs}
        onConfirm={confirmDelete}
        loading={busy}
        error={dialogError}
        title="Delete this artwork?"
        description={pendingDelete ? `"${pendingDelete.title}" and its images will be permanently removed.` : ''}
        confirmLabel="Delete permanently"
      />

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        onClose={closeDialogs}
        onConfirm={confirmCancel}
        loading={busy}
        error={dialogError}
        title="Cancel this auction?"
        description={
          pendingCancel
            ? `The auction for "${pendingCancel.artwork.title}" won't open, and the artwork becomes available again.`
            : ''
        }
        confirmLabel="Cancel auction"
      />
    </div>
  );
}
