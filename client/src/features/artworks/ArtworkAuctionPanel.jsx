import { Link } from 'react-router';
import { AuctionStatusBadge, Badge, Button, Card, Price } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

export function ArtworkAuctionPanel({ artwork, isOwner }) {
  const auction = artwork.latestAuction;
  const status = auction?.status;

  if (status === 'live' || status === 'scheduled') {
    const live = status === 'live';
    const hasBids = live && auction.bidCount > 0;

    return (
      <Card className={cn('p-6', live && 'ring-1 ring-live/40')}>
        <div className="flex items-center justify-between gap-3">
          <AuctionStatusBadge status={status} />
          <span className="text-xs tabular-nums text-fg-subtle">
            {live ? `Ends ${formatDateTime(auction.endTime)}` : `Opens ${formatDateTime(auction.startTime)}`}
          </span>
        </div>
        <p className="eyebrow mt-6 text-fg-subtle">{hasBids ? 'Current bid' : 'Starting price'}</p>
        <Price value={hasBids ? auction.currentPrice : auction.startingPrice} size="xl" tone="accent" />
        {live && (
          <p className="mt-1 text-sm text-fg-muted">
            {auction.bidCount} {auction.bidCount === 1 ? 'bid' : 'bids'} so far
          </p>
        )}
        <Button
          as={Link}
          to={paths.auction(auction.id)}
          size="lg"
          fullWidth
          variant={live ? 'primary' : 'secondary'}
          className="mt-6"
        >
          {live ? 'Enter the auction room' : 'View auction'}
        </Button>
      </Card>
    );
  }

  if (artwork.status === 'sold' && auction) {
    return (
      <Card className="p-6">
        <Badge tone="success">Sold</Badge>
        <p className="eyebrow mt-6 text-fg-subtle">Sold for</p>
        <Price value={auction.currentPrice} size="xl" />
        <p className="mt-1 text-sm text-fg-muted">Auction closed {formatDateTime(auction.endTime)}</p>
        <Button as={Link} to={paths.auction(auction.id)} variant="ghost" className="mt-4 -ml-3">
          View auction history <span aria-hidden="true">→</span>
        </Button>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <p className="eyebrow text-fg-subtle">Not at auction</p>
      <p className="mt-2 text-fg-muted">
        {isOwner
          ? 'This piece is ready. Schedule a timed auction whenever you like.'
          : "This piece isn't up for auction right now. Follow the artist's page for upcoming sales."}
      </p>
      {isOwner && (
        <Button as={Link} to={`${paths.studioNewAuction}?artwork=${artwork.id}`} fullWidth className="mt-5">
          Start an auction
        </Button>
      )}
    </Card>
  );
}
