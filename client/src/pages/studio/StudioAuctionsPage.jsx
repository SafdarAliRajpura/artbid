import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { usePagedList } from '@/hooks/usePagedList';
import { auctionsApi } from '@/features/auctions/api';
import { StudioAuctionList } from '@/features/auctions/StudioAuctionList';
import { Button, Chip, ConfirmDialog, EmptyState, LoadMore, PageHeader, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';

const FILTERS = [
  { id: 'all', label: 'All', status: 'scheduled,live,ended,cancelled', empty: 'No auctions yet' },
  { id: 'live', label: 'Live', status: 'live', empty: 'Nothing is live right now' },
  { id: 'scheduled', label: 'Upcoming', status: 'scheduled', empty: 'Nothing scheduled' },
  { id: 'ended', label: 'Ended', status: 'ended', empty: 'No finished auctions yet' },
  { id: 'cancelled', label: 'Cancelled', status: 'cancelled', empty: 'No cancelled auctions' },
];

/** The artist's auctions by stage, newest first, with cancel on the ones that haven't opened. */
export default function StudioAuctionsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.id === params.get('status')) ?? FILTERS[0];

  const list = usePagedList(
    (page, signal) => auctionsApi.list({ artist: user.id, status: filter.status, sort: 'newest', page, limit: 12 }, signal),
    [user.id, filter.id]
  );

  const [pendingCancel, setPendingCancel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');

  async function confirmCancel() {
    setBusy(true);
    setDialogError('');
    try {
      await auctionsApi.cancel(pendingCancel.id);
      setPendingCancel(null);
      list.reload();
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
        title="Auctions"
        description="Every auction you've run: what's live, what's coming up and how each one closed."
        action={
          <Button as={Link} to={paths.studioNewAuction}>
            New auction
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show auctions">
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

      {list.status === 'loading' ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : list.status === 'error' && !list.items.length ? (
        <EmptyState
          title="We couldn't load your auctions"
          description={list.error?.message}
          action={
            <Button variant="outline" onClick={list.reload}>
              Try again
            </Button>
          }
        />
      ) : list.items.length ? (
        <>
          <StudioAuctionList auctions={list.items} onCancel={setPendingCancel} />
          <LoadMore list={list} />
        </>
      ) : (
        <EmptyState
          title={filter.empty}
          description="Pick an available artwork and set a starting price. It takes under a minute."
          action={
            <Button as={Link} to={paths.studioNewAuction}>
              Create an auction
            </Button>
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        onClose={() => {
          setPendingCancel(null);
          setDialogError('');
        }}
        onConfirm={confirmCancel}
        loading={busy}
        error={dialogError}
        title="Cancel this auction?"
        description={
          pendingCancel ? `The auction for "${pendingCancel.artwork.title}" won't open, and the artwork becomes available again.` : ''
        }
        confirmLabel="Cancel auction"
        dismissLabel="Keep auction"
      />
    </div>
  );
}
