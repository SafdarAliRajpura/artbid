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
import { SalesChart } from '@/features/studio/SalesChart';
import { greeting } from '@/features/studio/insights';
import { canDeleteArtwork } from '@/features/artworks/status';
import { formatPrice, LOCALE } from '@/lib/format';

export default function StudioPage() {
  const { user, artistProfile } = useAuth();
  const slug = artistProfile?.slug;

  const profile = useAsync((signal) => artistsApi.me(signal), []);
  const auctions = useAsync(
    (signal) =>
      auctionsApi.list(
        {
          artist: user.id,
          status: 'scheduled,live,ended,cancelled',
          sort: 'newest',
          limit: 48,
        },
        signal
      ),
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
  // over every auction, worked out by the server (the list below shows the latest 48)
  const insights = profile.data?.insights;
  const auctionItems = auctions.data?.items ?? [];
  const liveCount = stats?.liveAuctions ?? 0;

  return (
    <div className="space-y-10">
      {/* greeting + quick actions */}
      <header
        data-theme="night"
        className="relative isolate overflow-hidden rounded-3xl border border-line bg-canvas p-6 text-fg sm:p-10"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(70%_90%_at_0%_0%,rgb(201_162_77/0.16),transparent_60%),radial-gradient(50%_70%_at_100%_100%,rgb(184_115_51/0.12),transparent_70%)]"
        />
        <p className="eyebrow text-accent">
          Your studio ·{' '}
          {new Intl.DateTimeFormat(LOCALE, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }).format(new Date())}
        </p>
        <h1 className="mt-3 text-display-lg motion-safe:animate-fade-up">
          {greeting()}, {user.name.split(' ')[0]}
        </h1>
        <p className="mt-2 max-w-xl text-fg-muted">
          {liveCount
            ? `You have ${liveCount} ${liveCount === 1 ? 'piece' : 'pieces'} under the hammer right now.`
            : 'Upload new work, keep your profile fresh and put pieces under the hammer.'}
        </p>
        <div data-reveal-stagger className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              to: paths.studioNewArtwork,
              label: 'Upload artwork',
              hint: 'Add a new piece',
              icon: 'M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
            },
            {
              to: paths.studioNewAuction,
              label: 'New auction',
              hint: 'Put a piece on the block',
              icon: 'M14 4l6 6-8 8-6-6 8-8ZM4 20h8',
            },
            {
              to: paths.studioProfile,
              label: 'Edit profile',
              hint: 'Bio, links & images',
              icon: 'M4 20h4L19 9l-4-4L4 16v4Z',
            },
            {
              to: slug ? paths.artist(slug) : paths.studioProfile,
              label: 'View public studio',
              hint: 'See what collectors see',
              icon: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
            },
          ].map((action) => (
            <Link
              key={action.label}
              to={action.to}
              className="group flex items-center gap-4 rounded-2xl border border-line bg-surface/60 p-4 transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-accent/50"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent transition-colors group-hover:bg-accent group-hover:text-accent-fg">
                <svg
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={action.icon} />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block font-medium text-fg">{action.label}</span>
                <span className="block truncate text-xs text-fg-subtle">{action.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      </header>

      {/* key numbers */}
      <dl data-reveal-stagger className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {[
          ['Artworks', stats?.artworks],
          ['Sold', stats?.sold],
          ['Live now', stats?.liveAuctions],
          ['Bids received', insights?.bidsReceived],
          ['Total raised', insights ? formatPrice(insights.raised) : undefined],
        ].map(([label, value]) => (
          <Card key={label} className="flex flex-col-reverse p-4 sm:p-5">
            <dt className="eyebrow mt-2 text-fg-subtle">{label}</dt>
            <dd className="font-display text-4xl leading-none tabular-nums lining-nums">
              {value ??
                (profile.status === 'error' ? <span className="text-fg-subtle">—</span> : <Skeleton className="h-9 w-14" />)}
            </dd>
          </Card>
        ))}
      </dl>

      {/* sales chart */}
      <section data-reveal className="space-y-4">
        <SectionHeading
          eyebrow="Performance"
          title="Recent sales"
          description="Final prices of your last sold pieces. Hover a bar for details."
        />
        <Card className="p-4 sm:p-6">
          {insights ? (
            <SalesChart sales={insights.sales} />
          ) : profile.status === 'error' ? (
            <p className="py-16 text-center text-sm text-fg-subtle">We couldn't load your sales.</p>
          ) : (
            <Skeleton className="h-[220px] w-full" />
          )}
        </Card>
      </section>

      <section data-reveal className="space-y-6">
        <SectionHeading title="Your auctions" />
        {auctions.status === 'loading' ? (
          <Skeleton className="h-40 w-full rounded-xl" />
        ) : auctions.status === 'error' ? (
          <EmptyState
            as="h3"
            title="We couldn't load your auctions"
            description={auctions.error.message}
            action={
              <Button variant="outline" onClick={auctions.reload}>
                Try again
              </Button>
            }
          />
        ) : auctionItems.length ? (
          <StudioAuctionList auctions={auctionItems} onCancel={setPendingCancel} />
        ) : (
          <EmptyState
            as="h3"
            title="No auctions yet"
            description="Pick an available artwork and set a starting price. It takes under a minute."
            action={
              <Button as={Link} to={paths.studioNewAuction}>
                Create your first auction
              </Button>
            }
          />
        )}
      </section>

      <section data-reveal className="space-y-8">
        <SectionHeading
          title="Your artworks"
          action={
            slug && (
              <Button as={Link} to={paths.artist(slug)} variant="ghost">
                View public profile <span aria-hidden="true">→</span>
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
              {artwork.hidden && (
                <p className="w-full rounded-md bg-warning/10 px-2.5 py-1.5 text-xs text-warning">
                  Hidden by ArtBid{artwork.hiddenReason ? `: ${artwork.hiddenReason}` : ''}. <Link to={paths.contact} className="underline underline-offset-2">Contact us</Link>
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
              as="h3"
              title="Your studio is empty"
              description="Upload your first artwork. You can schedule an auction for it right after."
              action={
                <Button as={Link} to={paths.studioNewArtwork}>
                  Upload your first artwork
                </Button>
              }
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
