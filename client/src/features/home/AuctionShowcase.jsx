import { Link } from 'react-router';
import { Button, SectionHeading } from '@/components/ui';
import { AuctionCard } from '@/features/auctions/AuctionCard';
import { paths } from '@/routes/paths';

function headingFor(items) {
  const statuses = new Set(items.map((a) => a.status));
  if (statuses.size === 1 && statuses.has('live')) return { eyebrow: 'Happening now', title: 'Live auctions' };
  if (statuses.has('live')) return { eyebrow: 'On the block', title: 'Live & upcoming auctions' };
  if (statuses.has('scheduled')) return { eyebrow: 'Coming up', title: 'Opening soon' };
  return { eyebrow: 'Results', title: 'Recently sold' };
}

/**
 * Always shows three auctions when any exist: live first, topped up with upcoming,
 * then recently ended — so the section never disappears when nothing is live.
 */
export function AuctionShowcase({ items }) {
  if (!items.length) return null;
  const { eyebrow, title } = headingFor(items);

  return (
    <section className="reveal space-y-8">
      <SectionHeading
        eyebrow={eyebrow}
        title={title}
        action={
          <Button as={Link} to={paths.auctions} variant="ghost" className="max-sm:-ml-5 sm:-mr-5">
            See all auctions <span aria-hidden="true">→</span>
          </Button>
        }
      />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((auction) => (
          <AuctionCard key={auction.id} auction={auction} />
        ))}
      </div>
    </section>
  );
}
