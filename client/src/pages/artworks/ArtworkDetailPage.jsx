import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { artworksApi } from '@/features/artworks/api';
import { ArtworkAuctionPanel } from '@/features/artworks/ArtworkAuctionPanel';
import { ArtworkStatusBadge } from '@/features/artworks/ArtworkStatusBadge';
import { Avatar, Badge, Button, ConfirmDialog, EmptyState, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { aspectRatioOf, mediumLabel } from '@/lib/media';
import { cn } from '@/lib/cn';
import { responsiveImage, SIZES } from '@/lib/images';
import { usePageMeta } from '@/hooks/usePageMeta';

function DetailSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]" aria-hidden="true">
      <Skeleton className="aspect-[4/5] w-full rounded-frame" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-14 w-4/5" />
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    </div>
  );
}

export default function ArtworkDetailPage() {
  const { artworkId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { status, data: artwork, error, reload } = useAsync(
    (signal) => artworksApi.get(artworkId, signal),
    [artworkId]
  );
  usePageMeta({
    title: artwork ? `${artwork.title}${artwork.profile ? ` by ${artwork.profile.displayName}` : ''}` : undefined,
    description: artwork?.description,
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => setActiveIndex(0), [artworkId]);

  if (status === 'loading') return <DetailSkeleton />;

  if (status === 'error') {
    const missing = error.status === 404 || error.status === 400;
    return (
      <EmptyState
        as="h1"
        title={missing ? "This artwork isn't on the wall" : "We couldn't load this artwork"}
        description={missing ? 'It may have been removed, or the link is incorrect.' : error.message}
        action={
          missing ? (
            <Button as={Link} to={paths.gallery} variant="outline">
              Back to the gallery
            </Button>
          ) : (
            <Button variant="outline" onClick={reload}>
              Try again
            </Button>
          )
        }
      />
    );
  }

  const images = artwork.images ?? [];
  const image = images[activeIndex] ?? images[0];
  const isOwner = Boolean(user && user.id === artwork.artist);
  const canDelete = isOwner && artwork.status === 'available' && !artwork.latestAuction;
  const profile = artwork.profile;

  const details = [
    ['Medium', mediumLabel(artwork.medium)],
    artwork.year && ['Year', artwork.year],
    artwork.dimensions?.width && [
      'Dimensions',
      `${artwork.dimensions.width} × ${artwork.dimensions.height} ${artwork.dimensions.unit}`,
    ],
    ['Images', images.length],
  ].filter(Boolean);

  async function handleDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await artworksApi.remove(artwork.id);
      navigate(paths.studio);
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  }

  return (
    <article className="space-y-8">
      <Link to={paths.gallery} className="inline-flex text-sm text-fg-muted transition-colors hover:text-fg">
        ← Back to the gallery
      </Link>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
        <figure className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="grid place-items-center overflow-hidden rounded-frame bg-surface-sunken shadow-frame">
            {image && (
              <img
                key={image.url}
                {...responsiveImage(image, { sizes: SIZES.detail })}
                alt={`${artwork.title} by ${profile?.displayName ?? 'the artist'}`}
                className="max-h-[78vh] w-full object-contain motion-safe:animate-fade-in"
                style={{ aspectRatio: aspectRatioOf(image) }}
              />
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, index) => (
                <button
                  key={img.url}
                  type="button"
                  aria-label={`Show image ${index + 1} of ${images.length}`}
                  aria-pressed={index === activeIndex}
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    'size-20 shrink-0 overflow-hidden rounded-md border transition-colors',
                    index === activeIndex ? 'border-accent' : 'border-line opacity-70 hover:opacity-100'
                  )}
                >
                  <img {...responsiveImage(img, { width: 64 })} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </figure>

        <div className="space-y-8 motion-safe:animate-fade-up">
          <header>
            <div className="flex flex-wrap items-center gap-3">
              <p className="eyebrow text-accent">
                {mediumLabel(artwork.medium)}
                {artwork.year ? ` · ${artwork.year}` : ''}
              </p>
              <ArtworkStatusBadge status={artwork.status} />
            </div>
            <h1 className="mt-3 text-display-lg">{artwork.title}</h1>
            {profile && (
              <Link to={paths.artist(profile.slug)} className="group mt-5 inline-flex items-center gap-3">
                <Avatar name={profile.displayName} src={profile.avatarUrl} size="lg" />
                <span>
                  <span className="block text-xs text-fg-subtle">Artist</span>
                  <span className="text-fg transition-colors group-hover:text-accent">{profile.displayName}</span>
                  {profile.isVerified && <span className="ml-2 text-xs text-accent">✓ Verified</span>}
                </span>
              </Link>
            )}
          </header>

          <ArtworkAuctionPanel artwork={artwork} isOwner={isOwner} />

          {artwork.description && (
            <section>
              <h2 className="eyebrow text-fg-subtle">About this work</h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-fg-muted">{artwork.description}</p>
            </section>
          )}

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-6 text-sm">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-fg-subtle">{label}</dt>
                <dd className="mt-0.5 tabular-nums text-fg">{value}</dd>
              </div>
            ))}
          </dl>

          {artwork.tags?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {artwork.tags.map((tag) => (
                <Link key={tag} to={`${paths.gallery}?q=${encodeURIComponent(tag)}`}>
                  <Badge className="transition-colors hover:text-fg">#{tag}</Badge>
                </Link>
              ))}
            </div>
          )}

          {isOwner && (
            <div className="flex flex-wrap gap-2 border-t border-line pt-6">
              {artwork.status !== 'sold' && (
                <Button as={Link} to={paths.studioEditArtwork(artwork.id)} variant="secondary">
                  Edit details
                </Button>
              )}
              {canDelete && (
                <Button variant="ghost" onClick={() => setConfirmOpen(true)}>
                  Delete artwork
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setDeleteError('');
        }}
        onConfirm={handleDelete}
        loading={deleting}
        error={deleteError}
        title="Delete this artwork?"
        description={`"${artwork.title}" and its images will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete permanently"
      />
    </article>
  );
}
