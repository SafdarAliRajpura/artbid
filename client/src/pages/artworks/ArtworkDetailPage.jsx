import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { artworksApi } from '@/features/artworks/api';
import { ArtworkAuctionPanel } from '@/features/artworks/ArtworkAuctionPanel';
import { CuratorNote } from '@/features/ai/CuratorNote';
import { useAiEnabled } from '@/features/ai/useAiEnabled';
import { AskAboutWork } from '@/features/ai/AskAboutWork';
import { ReadIn, useReadingLanguage } from '@/features/ai/ReadIn';
import { aiApi } from '@/features/ai/api';
import { ArtworkStatusBadge } from '@/features/artworks/ArtworkStatusBadge';
import { auctionStatusOf, canDeleteArtwork } from '@/features/artworks/status';
import { ShareButton } from '@/features/share/ShareButton';
import { artworkShareText } from '@/features/share/share';
import { Avatar, Badge, Button, ConfirmDialog, EmptyState, Skeleton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { aspectRatioOf, mediumLabel } from '@/lib/media';
import { cn } from '@/lib/cn';
import { responsiveImage, SIZES } from '@/lib/images';
import { usePageMeta } from '@/hooks/usePageMeta';
import { HeroPreview } from '@/components/layout/HeroPreview';
import { HERO_TRANSITION, previewFromState } from '@/lib/viewTransition';
import { ArtworkViewer } from '@/features/artworks/ArtworkViewer';
import { ProcessReveal } from '@/features/artworks/ProcessReveal';
import { processLockReason } from '@/features/artworks/process';
import { colourName } from '@/features/colour/colour';
import { AmbientGlow } from '@/components/layout/AmbientGlow';

function DetailSkeleton({ preview }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]" aria-hidden="true">
      <HeroPreview preview={preview} />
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
  const location = useLocation();
  const ai = useAiEnabled();
  const { status, data: artwork, error, reload } = useAsync(
    (signal) => artworksApi.get(artworkId, signal),
    [artworkId]
  );
  // "Read it in Hindi": the description and curator's note in the reader's language
  const [lang, setLang] = useReadingLanguage();
  const reading = ai && lang !== 'en' && artwork && !artwork.hidden;
  const translated = useAsync(
    (signal) => (reading ? aiApi.translation(artworkId, lang, signal) : Promise.resolve(null)),
    [artworkId, lang, reading]
  );
  const translation = reading && translated.status === 'success' ? translated.data : null;
  usePageMeta({
    title: artwork ? `${artwork.title}${artwork.profile ? ` by ${artwork.profile.displayName}` : ''}` : undefined,
    description: artwork?.description,
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [viewer, setViewer] = useState(null); // 'zoom' | 'room' | null

  useEffect(() => setActiveIndex(0), [artworkId]);

  if (status === 'loading') return <DetailSkeleton preview={previewFromState(location.state)} />;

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
  const canDelete = isOwner && canDeleteArtwork(artwork);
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
      <AmbientGlow image={artwork.coverImage ?? images[0]} />
      <ArtworkViewer
        open={Boolean(viewer)}
        initialMode={viewer ?? 'zoom'}
        onClose={() => setViewer(null)}
        image={image}
        title={artwork.title}
      />
      <Link to={paths.gallery} className="tap-link text-sm text-fg-muted transition-colors hover:text-fg">
        <span aria-hidden="true">←</span> Back to the gallery
      </Link>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
        <figure className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="group relative grid place-items-center overflow-hidden rounded-frame bg-surface-sunken shadow-frame">
            {image && (
              <button
                type="button"
                onClick={() => setViewer('zoom')}
                aria-label={`Open ${artwork.title} in the full-screen viewer`}
                className="block w-full cursor-zoom-in"
              >
                <img
                  key={image.url}
                  {...responsiveImage(image, { sizes: SIZES.detail })}
                  alt={`${artwork.title} by ${profile?.displayName ?? 'the artist'}`}
                  className="max-h-[78vh] w-full object-contain"
                  style={{ aspectRatio: aspectRatioOf(image), viewTransitionName: HERO_TRANSITION }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/55 px-3 py-1.5 text-xs text-white opacity-0 backdrop-blur-md transition-opacity duration-300 group-hover:opacity-100"
                >
                  Click to zoom
                </span>
              </button>
            )}
          </div>
          {image && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setViewer('zoom')}>
                Zoom &amp; inspect
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setViewer('room')}>
                View in a room
              </Button>
            </div>
          )}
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
              <ArtworkStatusBadge status={artwork.status} auctionStatus={auctionStatusOf(artwork)} />
            </div>
            <h1 className="mt-3 text-display-lg wrap-anywhere">{artwork.title}</h1>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              {profile && (
                <Link to={paths.artist(profile.slug)} className="group inline-flex items-center gap-3">
                  <Avatar name={profile.displayName} src={profile.avatarUrl} size="lg" />
                  <span>
                    <span className="block text-xs text-fg-subtle">Artist</span>
                    <span className="text-fg transition-colors group-hover:text-accent">{profile.displayName}</span>
                    {profile.isVerified && <span className="ml-2 text-xs text-accent">✓ Verified</span>}
                  </span>
                </Link>
              )}
              {!artwork.hidden && (
                <ShareButton type="artworks" id={artwork.id} title={artwork.title} text={artworkShareText(artwork)} heading="Share this artwork" />
              )}
            </div>
          </header>

          <ArtworkAuctionPanel artwork={artwork} isOwner={isOwner} />

          {ai && !artwork.hidden && <ReadIn lang={lang} onChange={setLang} status={translated.status} />}

          {artwork.description && (
            <section>
              <h2 className="eyebrow text-fg-subtle">About this work</h2>
              <p
                lang={translation?.description ? lang : undefined}
                className="mt-3 whitespace-pre-line leading-relaxed text-fg-muted"
              >
                {translation?.description || artwork.description}
              </p>
            </section>
          )}

          {ai && !artwork.hidden && <CuratorNote artworkId={artwork.id} translated={translation} />}

          {ai && !artwork.hidden && <AskAboutWork artworkId={artwork.id} />}

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-6 text-sm">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-fg-subtle">{label}</dt>
                <dd className="mt-0.5 tabular-nums text-fg">{value}</dd>
              </div>
            ))}
          </dl>

          {artwork.palette?.length > 0 && !artwork.hidden && (
            <div>
              <p className="text-sm text-fg-subtle">Palette</p>
              {/* each colour as wide as its share of the picture; each finds more works in it */}
              <div className="mt-2 flex h-9 gap-1 overflow-hidden rounded-md">
                {artwork.palette.map((tone) => (
                  <Link
                    key={tone.hex}
                    to={`${paths.gallery}?colour=${tone.hex.slice(1)}`}
                    aria-label={`More works in ${colourName(tone.hex)} (${Math.round(tone.weight * 100)}% of this piece)`}
                    title={`More works in ${colourName(tone.hex)}`}
                    className="min-w-7 ring-1 ring-black/20 ring-inset transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                    // shares are scaled up: flex-grow values adding up to less than 1 leave a gap
                    style={{ backgroundColor: tone.hex, flexGrow: tone.weight * 100, flexBasis: 0 }}
                  />
                ))}
              </div>
            </div>
          )}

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
              {!artwork.process?.length && !processLockReason(artwork) && (
                <Button as={Link} to={`${paths.studioEditArtwork(artwork.id)}#process`} variant="ghost">
                  Add process stages
                </Button>
              )}
              {canDelete && (
                <Button variant="ghost-danger" onClick={() => setConfirmOpen(true)}>
                  Delete artwork
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      <ProcessReveal artwork={artwork} />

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
