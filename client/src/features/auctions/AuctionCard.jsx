import { Link } from 'react-router';
import { AuctionStatusBadge, Card, Price } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatDateTime } from '@/lib/format';
import { CompactCountdown } from './Countdown';
import { SIZES } from '@/lib/images';
import { artLinkProps } from '@/lib/viewTransition';
import { ProgressiveImage } from '@/components/layout/ProgressiveImage';

function priceLabel(auction) {
  if (auction.status === 'ended') return auction.bidCount ? 'Sold for' : 'No bids';
  return auction.bidCount ? 'Current bid' : 'Starting price';
}

export function AuctionCard({ auction }) {
  const cover = auction.artwork?.coverImage ?? auction.artwork?.images?.[0];
  const isOpen = auction.status === 'live' || auction.status === 'scheduled';

  return (
    // full height, with the price row pinned to the bottom, so cards in a row line up when a title wraps
    <Card as="article" interactive className="group h-full overflow-hidden">
      <Link
        to={paths.auction(auction.id)}
        {...artLinkProps(cover)}
        data-cursor={auction.status === 'live' ? 'Bid' : 'View'}
        className="flex h-full flex-col focus-visible:outline-offset-[-3px]"
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-surface-sunken">
          {cover && (
            <ProgressiveImage
              image={cover}
              sizes={SIZES.grid3}
              className="size-full object-cover transition-[transform,opacity] duration-700 ease-gallery group-hover:scale-[1.03]"
            />
          )}
          <div className="absolute left-3 top-3 rounded-full bg-canvas/85 md:bg-canvas/70 md:backdrop-blur-sm">
            <AuctionStatusBadge status={auction.status} />
          </div>
          {isOpen && (
            <div className="absolute bottom-3 left-3 rounded-full bg-canvas/90 px-3 py-1 text-xs md:bg-canvas/75 md:backdrop-blur-sm">
              <span className="text-fg-subtle">{auction.status === 'live' ? 'Ends in ' : 'Opens in '}</span>
              <CompactCountdown
                target={auction.status === 'live' ? auction.endTime : auction.startTime}
                overText={auction.status === 'live' ? 'Closing…' : 'Opening…'}
                className="font-medium text-fg"
              />
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-4 p-5">
          <div>
            <h3 className="text-2xl leading-tight">{auction.artwork?.title}</h3>
            <p className="mt-1 text-sm text-fg-muted">by {auction.profile?.displayName}</p>
          </div>
          <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
            <div>
              <p className="eyebrow text-fg-subtle">{priceLabel(auction)}</p>
              <Price
                value={auction.bidCount ? auction.currentPrice : auction.startingPrice}
                size="lg"
                tone={auction.status === 'live' ? 'accent' : 'default'}
                flashKey={auction._flash}
              />
            </div>
            <p className="text-right text-xs tabular-nums text-fg-subtle">
              {auction.status === 'ended'
                ? formatDateTime(auction.endedAt ?? auction.endTime)
                : `${auction.bidCount} ${auction.bidCount === 1 ? 'bid' : 'bids'}`}
            </p>
          </div>
        </div>
      </Link>
    </Card>
  );
}
