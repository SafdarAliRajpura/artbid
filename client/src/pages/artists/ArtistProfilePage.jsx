import { Link, useParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { usePagedList } from '@/hooks/usePagedList';
import { artistsApi } from '@/features/artists/api';
import { ArtworkGrid } from '@/features/artworks/ArtworkGrid';
import { Avatar, Badge, Button, Card, EmptyState, PageLoader, SectionHeading } from '@/components/ui';
import { paths } from '@/routes/paths';
import { mediumLabel } from '@/lib/media';
import { responsiveImage } from '@/lib/images';
import { usePageMeta } from '@/hooks/usePageMeta';
import { LOCALE } from '@/lib/format';

const COVER_FALLBACK =
  'radial-gradient(80% 120% at 15% 0%, #85672c 0%, transparent 60%), radial-gradient(70% 100% at 90% 100%, #b87333 0%, transparent 55%), linear-gradient(120deg, #16161b, #0b0b0d)';

const SOCIAL_LABELS = { website: 'Website', instagram: 'Instagram', behance: 'Behance', x: 'X' };

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

export default function ArtistProfilePage() {
  const { slug } = useParams();
  const { artistProfile: myProfile } = useAuth();

  const artist = useAsync((signal) => artistsApi.get(slug, signal), [slug]);
  const works = usePagedList((page, signal) => artistsApi.artworks(slug, { page, limit: 12 }, signal), [slug]);
  usePageMeta({ title: artist.data?.displayName, description: artist.data?.bio });

  if (artist.status === 'loading') return <PageLoader label="Loading artist" />;

  if (artist.status === 'error') {
    const missing = artist.error.status === 404 || artist.error.status === 400;
    return (
      <EmptyState
        as="h1"
        title={missing ? "We couldn't find this artist" : 'Something went wrong'}
        description={missing ? 'The profile may have moved, or the link is incorrect.' : artist.error.message}
        action={
          missing ? (
            <Button as={Link} to={paths.gallery} variant="outline">
              Browse the gallery
            </Button>
          ) : (
            <Button variant="outline" onClick={artist.reload}>
              Try again
            </Button>
          )
        }
      />
    );
  }

  const a = artist.data;
  const isMe = myProfile?.slug === a.slug;
  const links = Object.entries(a.socialLinks ?? {}).filter(([, url]) => url);
  const memberSince = a.user?.createdAt
    ? new Date(a.user.createdAt).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })
    : null;

  return (
    <div className="space-y-14">
      <header className="motion-safe:animate-fade-in">
        <div
          className="relative h-44 overflow-hidden rounded-frame shadow-frame sm:h-64"
          style={a.coverUrl ? undefined : { background: COVER_FALLBACK }}
        >
          {a.coverUrl && <img {...responsiveImage(a.coverUrl, { sizes: '100vw' })} alt="" className="size-full object-cover" />}
        </div>

        <div className="relative z-10 flex flex-col gap-4 px-2 pt-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pt-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="-mt-16 inline-flex w-fit shrink-0 rounded-full bg-canvas p-1 sm:-mt-20">
              <Avatar name={a.displayName} src={a.avatarUrl} size="2xl" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-display-lg">{a.displayName}</h1>
                {a.isVerified && <Badge tone="accent">✓ Verified</Badge>}
              </div>
              <p className="mt-1 text-fg-muted">
                {[a.location, memberSince && `On ArtBid since ${memberSince}`].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          {isMe && (
            <Button as={Link} to={paths.studioProfile} variant="secondary" className="w-fit shrink-0">
              Edit profile
            </Button>
          )}
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
        <section className="space-y-6">
          <h2 className="eyebrow text-fg-subtle">About</h2>
          <p className="max-w-prose whitespace-pre-line leading-relaxed text-fg-muted">
            {a.bio || `${a.displayName} hasn't written a bio yet.`}
          </p>
          {a.specialties?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {a.specialties.map((s) => (
                <Badge key={s}>{mediumLabel(s)}</Badge>
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <Card className="grid grid-cols-3 divide-x divide-line p-0">
            {[
              ['Works', a.stats.artworks],
              ['Sold', a.stats.sold],
              ['Live now', a.stats.liveAuctions],
            ].map(([label, value]) => (
              <div key={label} className="p-4 text-center">
                <p className="font-sans text-2xl font-semibold tabular-nums">{value}</p>
                <p className="eyebrow mt-1 text-fg-subtle">{label}</p>
              </div>
            ))}
          </Card>
          {links.length > 0 && (
            <Card className="p-4">
              <p className="eyebrow text-fg-subtle">Elsewhere</p>
              <ul className="mt-3 space-y-2 text-sm">
                {links.map(([key, url]) => (
                  <li key={key} className="flex justify-between gap-3">
                    <span className="text-fg-subtle">{SOCIAL_LABELS[key]}</span>
                    <a href={url} target="_blank" rel="noopener noreferrer" className="truncate text-accent underline-offset-4 hover:underline">
                      {hostOf(url)}
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>

      <section className="space-y-8">
        <SectionHeading eyebrow="Portfolio" title={`Works by ${a.displayName}`} />
        <ArtworkGrid
          list={works}
          showArtist={false}
          maxColumns={3}
          emptyState={
            <EmptyState
              title="No works yet"
              description={isMe ? 'Upload your first piece to start building your portfolio.' : 'Check back soon for new pieces.'}
              action={
                isMe && (
                  <Button as={Link} to={paths.studioNewArtwork}>
                    Upload artwork
                  </Button>
                )
              }
            />
          }
        />
      </section>
    </div>
  );
}
