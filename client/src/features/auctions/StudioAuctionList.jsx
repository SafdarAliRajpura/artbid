import { Link } from 'react-router';
import { AuctionStatusBadge, Button, Card, Price } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatDateTime } from '@/lib/format';
import { responsiveImage } from '@/lib/images';
import { cancelledCopy } from './cancelled';

function timeline(auction) {
  switch (auction.status) {
    case 'scheduled':
      return `Opens ${formatDateTime(auction.startTime)}`;
    case 'live':
      return `Closes ${formatDateTime(auction.endTime)}`;
    case 'cancelled':
      return cancelledCopy(auction.cancelledBy).studio;
    default:
      return `Ended ${formatDateTime(auction.endedAt ?? auction.endTime)} · ${auction.winner ? 'Sold' : 'No bids'}`;
  }
}

export function StudioAuctionList({ auctions, onCancel }) {
  return (
    <Card as="ul" size="sm" bleed flat className="divide-y divide-line overflow-hidden">
      {auctions.map((auction) => {
        const cover = auction.artwork?.coverImage ?? auction.artwork?.images?.[0];
        return (
          <li key={auction.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
            <Link to={paths.artwork(auction.artwork.id)} className="group flex min-w-0 flex-1 items-center gap-4">
              {cover && <img {...responsiveImage(cover, { width: 56 })} alt="" className="size-14 shrink-0 rounded-frame object-cover" />}
              <div className="min-w-0">
                <p className="truncate font-display text-lg transition-colors group-hover:text-accent">
                  {auction.artwork.title}
                </p>
                <p className="text-xs tabular-nums text-fg-subtle">{timeline(auction)}</p>
              </div>
            </Link>
            <div className="flex items-center justify-between gap-6 sm:justify-end">
              <AuctionStatusBadge status={auction.status} />
              <div className="text-right">
                <Price value={auction.currentPrice} tone={auction.status === 'live' ? 'accent' : 'default'} />
                <p className="text-xs tabular-nums text-fg-subtle">
                  {auction.bidCount} {auction.bidCount === 1 ? 'bid' : 'bids'}
                </p>
              </div>
              {auction.status === 'scheduled' && (
                <Button size="sm" variant="ghost-danger" onClick={() => onCancel(auction)}>
                  Cancel
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </Card>
  );
}
