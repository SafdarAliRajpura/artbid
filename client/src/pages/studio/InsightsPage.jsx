import { Link } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { artistsApi } from '@/features/artists/api';
import { AreaChart, RankBars } from '@/features/admin/charts';
import { StatGrid } from '@/features/dashboard/components';
import { Button, Card, EmptyState, PageHeader, SectionHeading, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { formatPrice } from '@/lib/format';

const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`);

/**
 * How collectors respond to the artist's work: bids over the last 30 days, the works that drew
 * the most bids, how many different collectors bid, and how auctions tend to close.
 */
export default function InsightsPage() {
  const insights = useAsync((signal) => artistsApi.insights(signal), []);
  const data = insights.data;

  if (insights.status === 'error' && !data) {
    return (
      <div className="space-y-10">
        <PageHeader eyebrow="Artist dashboard" title="Insights" />
        <EmptyState
          title="We couldn't load your insights"
          description={insights.error.message}
          action={
            <Button variant="outline" onClick={insights.reload}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Artist dashboard"
        title="Insights"
        description="How collectors respond to your work, over every auction you've run."
      />

      <StatGrid
        items={[
          { label: 'Collectors', value: data?.bidders, hint: 'Different people who bid' },
          {
            label: 'Sell-through',
            value: data ? percent(data.sellThrough) : undefined,
            hint: data ? `Of ${data.finished} finished ${data.finished === 1 ? 'auction' : 'auctions'}` : undefined,
          },
          { label: 'Above start', value: data ? percent(data.uplift) : undefined, hint: 'Average closing price vs starting price' },
          { label: 'Bids per auction', value: data ? (data.avgBids ?? '—') : undefined, hint: 'Average, finished auctions' },
        ]}
      />

      <section className="space-y-4">
        <SectionHeading
          title="Bids on your work"
          description={
            data
              ? `${data.bidsInPeriod} ${data.bidsInPeriod === 1 ? 'bid' : 'bids'} in the last ${data.days} days. Hover or tap the line for each day.`
              : `Bids each day for the last 30 days.`
          }
        />
        <Card className="p-4 sm:p-6">
          {data ? (
            <AreaChart series={data.bidsByDay} field="bids" label="Bids per day" />
          ) : (
            <Skeleton className="h-[200px] w-full" />
          )}
        </Card>
      </section>

      <section className="space-y-4">
        <SectionHeading
          title="Most-bid works"
          description="The pieces collectors competed for most, over all your auctions."
          action={
            <Button as={Link} to={paths.studioArtworks} variant="ghost" size="sm">
              All artworks <span aria-hidden="true">→</span>
            </Button>
          }
        />
        <Card className="p-5 sm:p-6">
          {data ? (
            <RankBars
              rows={data.topWorks.map((w) => ({
                label: w.title,
                value: w.bids,
                note: `top bid ${formatPrice(w.top)}`,
              }))}
              format={(n) => `${n} ${n === 1 ? 'bid' : 'bids'}`}
              empty="No bids yet. Once collectors bid on your work, your most-wanted pieces show here."
            />
          ) : (
            <Skeleton className="h-40 w-full" />
          )}
        </Card>
      </section>
    </div>
  );
}
