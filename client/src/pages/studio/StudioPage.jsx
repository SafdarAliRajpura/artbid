import { Link } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { artistsApi } from '@/features/artists/api';
import { Badge, Button, Card, EmptyState, SectionHeading, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { SalesChart } from '@/features/studio/SalesChart';
import { greeting } from '@/features/studio/insights';
import { CompactCountdown } from '@/features/auctions/Countdown';
import { dueText } from '@/features/payments/paymentView';
import { AttentionItem, AttentionList, LotRow, StatGrid } from '@/features/dashboard/components';
import { formatPrice, formatRelative, LOCALE } from '@/lib/format';

/** "Payment due within 1 day 6 h" (the buyer's deadline, told to the artist), or overdue. */
function buyerDue(dueAt) {
  if (!dueAt) return 'Waiting for the buyer to pay';
  if (new Date(dueAt).getTime() <= Date.now()) return 'The buyer’s payment is overdue';
  return dueText(dueAt).replace(/^Pay within/, 'Payment due within');
}

function attentionFor(item) {
  switch (item.kind) {
    case 'ending':
      return (
        <AttentionItem
          key={`ending-${item.auctionId}`}
          tone="accent"
          image={item.image}
          title={item.title}
          detail={
            <>
              Closes in <CompactCountdown target={item.endTime} /> at{' '}
              <span className="tabular-nums text-fg">{formatPrice(item.currentPrice)}</span> ·{' '}
              {item.bidCount} {item.bidCount === 1 ? 'bid' : 'bids'}
            </>
          }
          action={
            <Button as={Link} to={paths.auction(item.auctionId)} size="sm" variant="secondary">
              Watch the room
            </Button>
          }
        />
      );
    case 'awaiting':
      return (
        <AttentionItem
          key={`awaiting-${item.auctionId}`}
          tone={item.dueAt && new Date(item.dueAt).getTime() <= Date.now() ? 'danger' : 'warning'}
          image={item.image}
          title={item.title}
          detail={
            <>
              Sold for <span className="tabular-nums text-fg">{formatPrice(item.amount)}</span>
              {item.buyer && <> to {item.buyer}</>}. {buyerDue(item.dueAt)}.
            </>
          }
          action={
            <Button as={Link} to={paths.payment(item.auctionId)} size="sm" variant="ghost">
              Details
            </Button>
          }
        />
      );
    case 'hidden':
      return (
        <AttentionItem
          key={`hidden-${item.artworkId}`}
          tone="danger"
          title={item.title}
          detail={<>Hidden from the site by ArtBid{item.reason ? `: ${item.reason}` : ''}.</>}
          action={
            <Button as={Link} to={paths.contact} size="sm" variant="ghost">
              Contact us
            </Button>
          }
        />
      );
    case 'idle':
      return (
        <AttentionItem
          key="idle"
          tone="neutral"
          image={item.works[0]?.image ?? null}
          title={`${item.count} ${item.count === 1 ? 'work isn’t' : 'works aren’t'} in an auction`}
          detail={item.works.map((w) => w.title).join(', ') + (item.count > item.works.length ? '…' : '')}
          action={
            <Button as={Link} to={`${paths.studioArtworks}?status=available`} size="sm" variant="secondary">
              Put one up
            </Button>
          }
        />
      );
    default:
      return null;
  }
}

/**
 * The artist's dashboard home: a greeting with quick actions, the key numbers, what needs them
 * now (lots closing within a day, buyers who haven't paid, works ArtBid hid, works sitting idle),
 * what's on the block and the latest sales.
 */
export default function StudioPage() {
  const { user, artistProfile } = useAuth();
  const slug = artistProfile?.slug;

  const profile = useAsync((signal) => artistsApi.me(signal), []);
  const dash = useAsync((signal) => artistsApi.dashboard(signal), []);

  const stats = profile.data?.stats;
  // over every auction, worked out by the server
  const insights = profile.data?.insights;
  const liveCount = stats?.liveAuctions ?? 0;
  const data = dash.data;

  return (
    <div className="space-y-12">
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
        <div data-reveal-stagger className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
      <StatGrid
        failed={profile.status === 'error'}
        items={[
          { label: 'Artworks', value: stats?.artworks, hint: stats ? `${stats.sold} sold` : undefined },
          { label: 'Live now', value: stats?.liveAuctions },
          { label: 'Bids received', value: insights?.bidsReceived },
          { label: 'Total raised', value: insights ? formatPrice(insights.raised) : undefined, hint: 'Paid, less refunds' },
        ]}
      />

      <section className="space-y-5" aria-labelledby="studio-attention">
        <SectionHeading eyebrow="Now" title={<span id="studio-attention">Needs your attention</span>} />
        {dash.status === 'error' && !data ? (
          <EmptyState
            as="h3"
            title="We couldn't load this"
            description={dash.error.message}
            action={
              <Button variant="outline" onClick={dash.reload}>
                Try again
              </Button>
            }
          />
        ) : (
          <AttentionList status={data ? 'success' : 'loading'} clear="All clear: nothing needs you right now.">
            {data?.attention.map(attentionFor)}
          </AttentionList>
        )}
      </section>

      <section className="space-y-4" aria-labelledby="studio-block">
        <SectionHeading
          title={<span id="studio-block">On the block</span>}
          action={
            <Button as={Link} to={paths.studioAuctions} variant="ghost" size="sm">
              All auctions <span aria-hidden="true">→</span>
            </Button>
          }
        />
        {!data ? (
          dash.status === 'error' ? null : <Skeleton className="h-40 w-full rounded-xl" />
        ) : data.onBlock.length ? (
          <Card className="px-4 sm:px-5">
            <ul className="divide-y divide-line">
              {data.onBlock.map((lot) => (
                <LotRow
                  key={lot.auctionId}
                  to={paths.auction(lot.auctionId)}
                  image={lot.image}
                  title={lot.title}
                  meta={
                    lot.status === 'live' ? (
                      <>
                        <span className="tabular-nums text-fg">{formatPrice(lot.currentPrice)}</span> · {lot.bidCount}{' '}
                        {lot.bidCount === 1 ? 'bid' : 'bids'} · ends in <CompactCountdown target={lot.endTime} />
                      </>
                    ) : (
                      <>
                        Starts at {formatPrice(lot.startingPrice)} · opens {formatRelative(lot.startTime)}
                      </>
                    )
                  }
                  aside={
                    lot.status === 'live' ? (
                      <Badge tone="live" dot pulse>
                        Live
                      </Badge>
                    ) : (
                      <Badge tone="info">Upcoming</Badge>
                    )
                  }
                />
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState
            as="h3"
            title="Nothing on the block"
            description="Pick an available artwork and set a starting price. It takes under a minute."
            action={
              <Button as={Link} to={paths.studioNewAuction}>
                Create an auction
              </Button>
            }
          />
        )}
        {data && data.onBlockTotal > data.onBlock.length && (
          <p className="text-sm text-fg-subtle">
            And {data.onBlockTotal - data.onBlock.length} more in{' '}
            <Link to={paths.studioAuctions} className="text-accent underline-offset-2 hover:underline">
              Auctions
            </Link>
            .
          </p>
        )}
      </section>
      {/* sales chart */}
      <section data-reveal className="space-y-4">
        <SectionHeading
          eyebrow="Performance"
          title="Recent sales"
          description="Final prices of your last sold pieces. Hover a bar for details."
          action={
            <Button as={Link} to={paths.studioEarnings} variant="ghost" size="sm">
              Earnings <span aria-hidden="true">→</span>
            </Button>
          }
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
    </div>
  );
}
