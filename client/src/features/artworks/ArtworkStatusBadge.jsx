import { Badge } from '@/components/ui';
import { ARTWORK_STATUS_LABELS } from '@/lib/media';
import { artworkStatusStyle } from './status';

/**
 * The artwork's sale status. Pass `auctionStatus` (its latest auction's) where it's known: a work
 * whose auction hasn't opened yet reads "Upcoming", not "In auction".
 */
export function ArtworkStatusBadge({ status, auctionStatus, ...props }) {
  if (status === 'in_auction' && auctionStatus === 'scheduled') {
    return (
      <Badge tone="info" {...props}>
        Upcoming
      </Badge>
    );
  }
  return (
    <Badge tone={artworkStatusStyle(status).tone} {...props}>
      {ARTWORK_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}
