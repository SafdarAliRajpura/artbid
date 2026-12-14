import { Link } from 'react-router';
import { Avatar, Badge, Button } from '@/components/ui';
import { mediumLabel } from '@/lib/media';
import { responsiveImage } from '@/lib/images';
import { artLinkProps } from '@/lib/viewTransition';
import { paths } from '@/routes/paths';
import { cn } from '@/lib/cn';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Week number since the epoch: the spotlight changes once a week, the same for every visitor. */
export const weekIndex = (now = Date.now()) => Math.floor(now / WEEK_MS);

/** This week's artist among those who have work to show (stable order by slug). */
export function pickSpotlight(artists, now = Date.now()) {
  const eligible = artists.filter((a) => (a.artworksCount ?? 0) > 0).sort((a, b) => a.slug.localeCompare(b.slug));
  return eligible.length ? eligible[weekIndex(now) % eligible.length] : null;
}

export function ArtistSpotlight({ artist, artworks, liveAuction }) {
  if (!artist) return null;
  const works = artworks.slice(0, 3);
  const [lead, ...rest] = works;
  const leadCover = lead && (lead.coverImage ?? lead.images?.[0]);

  return (
    <section aria-labelledby="spotlight-title" className="reveal relative isolate overflow-hidden rounded-3xl border border-line">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(80%_70%_at_100%_0%,rgb(201_162_77/0.10),transparent_70%)]" />
      <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:p-14">
        {/* collage of the artist's work */}
        <div className="grid grid-cols-3 grid-rows-2 gap-3 sm:gap-4" style={{ aspectRatio: '6 / 5' }}>
          {lead ? (
            <Link
              to={paths.artwork(lead.id)}
              {...artLinkProps(leadCover)}
              className={cn('group relative row-span-2 overflow-hidden rounded-lg shadow-frame', rest.length ? 'col-span-2' : 'col-span-3')}
            >
              {leadCover && (
                <img
                  {...responsiveImage(leadCover, { sizes: '(min-width: 1024px) 32vw, 66vw' })}
                  alt={lead.title}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-[1200ms] ease-gallery group-hover:scale-[1.04]"
                />
              )}
              {liveAuction?.artwork?.id === lead.id && (
                <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-canvas/85 px-2.5 py-1 text-2xs font-semibold uppercase tracking-wider text-accent">
                  <span className="size-1.5 rounded-full bg-live motion-safe:animate-live-pulse" aria-hidden="true" />
                  On the block
                </span>
              )}
            </Link>
          ) : (
            <div className="col-span-3 row-span-2 rounded-lg bg-surface-sunken" />
          )}
          {/* the collage fits the works there are: one tall tile beside the lead when there are two */}
          {rest.map((work) => {
            const cover = work.coverImage ?? work.images?.[0];
            return (
              <Link
                key={work.id}
                to={paths.artwork(work.id)}
                {...artLinkProps(cover)}
                className={cn('group overflow-hidden rounded-lg shadow-card', rest.length === 1 && 'row-span-2')}
              >
                {cover && (
                  <img
                    {...responsiveImage(cover, { sizes: '(min-width: 1024px) 16vw, 33vw' })}
                    alt={work.title}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-[1200ms] ease-gallery group-hover:scale-[1.06]"
                  />
                )}
              </Link>
            );
          })}
        </div>

        {/* the studio visit */}
        <div className="flex flex-col justify-center">
          <p className="eyebrow text-accent">Studio visit · Artist of the week</p>
          <div className="mt-5 flex items-center gap-4">
            <Avatar name={artist.displayName} src={artist.avatarUrl || undefined} size="xl" />
            <div className="min-w-0">
              <h2 id="spotlight-title" className="text-display-md leading-tight">
                {artist.displayName}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
                {artist.location && <span>{artist.location}</span>}
                {artist.isVerified && <Badge tone="accent">✓ Verified</Badge>}
              </p>
            </div>
          </div>

          {artist.bio && (
            <blockquote className="relative mt-8 border-l-2 border-accent/60 pl-6">
              <span aria-hidden="true" className="absolute -left-1 -top-6 font-display text-7xl leading-none text-accent/30">
                “
              </span>
              <p className="font-display text-2xl italic leading-snug text-fg sm:text-3xl">{artist.bio}</p>
            </blockquote>
          )}

          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4 text-sm">
            <div>
              <dt className="eyebrow text-fg-subtle">Works</dt>
              <dd className="mt-1 font-display text-3xl lining-nums">{artist.artworksCount ?? 0}</dd>
            </div>
            {artist.specialties?.length > 0 && (
              <div>
                <dt className="eyebrow text-fg-subtle">Works in</dt>
                <dd className="mt-2 text-fg-muted">{artist.specialties.map(mediumLabel).join(' · ')}</dd>
              </div>
            )}
          </dl>

          <div className="mt-9 flex flex-wrap gap-3">
            <Button as={Link} to={paths.artist(artist.slug)} viewTransition>
              Visit the studio <span aria-hidden="true">→</span>
            </Button>
            {liveAuction && (
              <Button as={Link} to={paths.auction(liveAuction.id)} variant="secondary">
                Bid on “{liveAuction.artwork?.title}”
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
