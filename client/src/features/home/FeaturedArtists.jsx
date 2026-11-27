import { Link } from 'react-router';
import { Avatar, Badge, Card, SectionHeading } from '@/components/ui';
import { mediumLabel } from '@/lib/media';
import { paths } from '@/routes/paths';
import { responsiveImage, SIZES } from '@/lib/images';

function ArtistCard({ artist, works }) {
  const thumbs = works.slice(0, 3);

  return (
    <Card as="article" interactive className="group overflow-hidden">
      <Link to={paths.artist(artist.slug)} className="block focus-visible:outline-offset-[-3px]">
        <div className="grid aspect-[3/1] grid-cols-3 gap-px bg-line">
          {thumbs.length ? (
            thumbs.map((work) => {
              const cover = work.coverImage ?? work.images?.[0];
              return (
                <div key={work.id} className="overflow-hidden bg-surface-sunken">
                  {cover && (
                    <img
                      {...responsiveImage(cover, { sizes: '(min-width: 1024px) 12vw, 33vw' })}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover transition-transform duration-700 ease-gallery group-hover:scale-[1.06]"
                    />
                  )}
                </div>
              );
            })
          ) : artist.coverUrl ? (
            <img {...responsiveImage(artist.coverUrl, { sizes: SIZES.grid3 })} alt="" loading="lazy" className="col-span-3 size-full object-cover" />
          ) : (
            <div className="col-span-3 bg-gradient-to-br from-gold-800/50 via-surface-raised to-copper-600/30" />
          )}
          {thumbs.length > 0 &&
            Array.from({ length: 3 - thumbs.length }, (_, i) => <div key={`pad-${i}`} className="bg-surface-sunken" />)}
        </div>

        <div className="relative px-5 pb-5">
          <Avatar
            name={artist.displayName}
            src={artist.avatarUrl || undefined}
            size="lg"
            className="-mt-6 ring-4 ring-surface"
          />
          <div className="mt-3 flex items-center gap-2">
            <h3 className="truncate text-2xl leading-tight">{artist.displayName}</h3>
            {artist.isVerified && <Badge tone="accent">✓ Verified</Badge>}
          </div>
          <p className="mt-1 text-sm text-fg-muted">
            {[artist.location, `${artist.artworksCount ?? 0} ${artist.artworksCount === 1 ? 'work' : 'works'}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {artist.specialties?.length > 0 && (
            <p className="mt-3 text-xs uppercase tracking-wider text-fg-subtle">
              {artist.specialties.map(mediumLabel).join(' / ')}
            </p>
          )}
        </div>
      </Link>
    </Card>
  );
}

export function FeaturedArtists({ artists, artworks }) {
  if (!artists.length) return null;

  return (
    <section className="reveal space-y-8">
      <SectionHeading
        eyebrow="The studios"
        title="Featured artists"
        description="Independent creators running their own auctions on ArtBid."
      />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {artists.map((artist) => (
          <ArtistCard
            key={artist.id}
            artist={artist}
            works={artworks.filter((work) => work.profile?.id === artist.id)}
          />
        ))}
      </div>
    </section>
  );
}
