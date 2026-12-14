import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { Alert, Button, LoadMore, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDateTime, formatPrice, formatRelative } from '@/lib/format';
import { responsiveImage } from '@/lib/images';
import { mediumLabel } from '@/lib/media';
import { frameRatio, wallStatus } from './adminMath';
import { Icon } from './icons';

/** The frame's gilt border and the mat inside it, in px: counted into each work's width so a row lines up. */
const FRAME = 26;

const DOT = {
  sold: 'bg-[#c0262d]', // the gallery's red dot
  live: 'bg-live animate-pulse motion-reduce:animate-none',
  scheduled: 'bg-info',
  available: 'bg-success',
  hidden: 'bg-warning',
};

/** The work in a gilt frame on a cream mat; a pool of light falls on it when you point at it. */
function Framed({ work, onInspect }) {
  return (
    <button
      type="button"
      onClick={onInspect}
      aria-label={`Look closer at ${work.title}`}
      className="group/frame relative block w-full rounded-[3px] bg-[linear-gradient(145deg,#f0d999,#b08a3a_40%,#e9cf8f_65%,#85672c)] p-[5px] shadow-[0_14px_28px_-14px_rgb(0_0_0/0.7),0_2px_4px_rgb(0_0_0/0.25)] transition-[translate,box-shadow] duration-500 ease-gallery hover:-translate-y-1 hover:shadow-[0_24px_40px_-16px_rgb(0_0_0/0.75),0_2px_4px_rgb(0_0_0/0.25)]"
    >
      {/* the picture light's pool on the wall above */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-10 h-24 bg-[radial-gradient(ellipse_at_50%_0%,rgb(255_226_160/0.28),transparent_70%)] opacity-0 transition-opacity duration-500 group-hover/frame:opacity-100"
      />
      <span className="block bg-[#f4efe4] p-2 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.25),inset_0_2px_6px_rgb(0_0_0/0.25)]">
        <span
          className="block overflow-hidden bg-[#e6dfd0] shadow-[0_0_0_1px_rgb(0_0_0/0.18)]"
          style={{ aspectRatio: frameRatio(work.image) }}
        >
          {work.image?.url && (
            <img
              {...responsiveImage(work.image, { width: 420, sizes: '(min-width: 640px) 25vw, 50vw' })}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-700 ease-gallery group-hover/frame:scale-[1.03]"
            />
          )}
        </span>
      </span>
    </button>
  );
}

/** A hidden work, turned to face the wall: the back of the canvas, with the reason on a tag. */
function FacingWall({ work, onInspect }) {
  return (
    <button
      type="button"
      onClick={onInspect}
      aria-label={`Look closer at ${work.title}, hidden`}
      className="relative block w-full overflow-hidden rounded-[2px] border-[7px] border-[#7a5a36] bg-[#c4a77d] shadow-[0_14px_28px_-14px_rgb(0_0_0/0.7)] transition-[translate] duration-500 ease-gallery hover:-translate-y-1"
      style={{ aspectRatio: frameRatio(work.image) }}
    >
      {/* the linen's weave and the stretcher's cross bars */}
      <span
        aria-hidden="true"
        className="absolute inset-0 opacity-40 [background:repeating-linear-gradient(0deg,rgb(0_0_0/0.12)_0_1px,transparent_1px_3px),repeating-linear-gradient(90deg,rgb(0_0_0/0.1)_0_1px,transparent_1px_3px)]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 bg-[#8a6840] shadow-[0_2px_4px_rgb(0_0_0/0.3)]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-[#8a6840] shadow-[2px_0_4px_rgb(0_0_0/0.3)]"
      />
      {/* the tag pinned to the back */}
      <span className="absolute inset-x-3 top-1/2 mx-auto max-w-44 -translate-y-1/2 rotate-[-3deg] rounded-sm bg-[#fbf8f1] px-3 pb-2.5 pt-3 text-left text-[#3b3226] shadow-[0_6px_14px_-6px_rgb(0_0_0/0.6)]">
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1 size-2 -translate-x-1/2 rounded-full bg-[#c0262d] shadow-[0_1px_2px_rgb(0_0_0/0.5)]"
        />
        <span className="flex items-center gap-1.5 text-[0.625rem] font-semibold uppercase tracking-[0.18em] text-[#8a4b12]">
          <Icon name="eyeOff" className="size-3" /> Hidden
        </span>
        {work.hiddenReason && (
          <span className="mt-1 line-clamp-3 block font-display text-sm italic leading-snug">
            “{work.hiddenReason}”
          </span>
        )}
        {work.hiddenAt && (
          <span className="mt-1 block text-[0.6875rem] text-[#6b5f4e]" title={formatDateTime(work.hiddenAt)}>
            {formatRelative(work.hiddenAt)}
          </span>
        )}
      </span>
    </button>
  );
}

/** The museum label under a work: artist, title, medium and year, where it stands, and Hide. */
function WallLabel({ work, onArtist, onLot, onToggleHidden }) {
  const status = wallStatus(work, formatPrice);
  const line = (
    <>
      <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', DOT[status.tone])} />
      <span className="truncate">{status.text}</span>
    </>
  );
  return (
    <div className="mt-4 border-l-2 border-accent/50 pl-3 text-xs">
      <button
        type="button"
        onClick={onArtist}
        className="block max-w-full truncate text-[0.625rem] font-semibold uppercase tracking-[0.18em] text-fg-subtle transition-colors hover:text-accent max-sm:py-1.5"
        title={`${work.artist}: open their record`}
      >
        {work.artist || 'Unknown artist'}
      </button>
      {work.hidden ? (
        <p className="truncate font-display text-base leading-snug text-fg-muted">{work.title}</p>
      ) : (
        <Link
          to={paths.artwork(work.id)}
          className="block truncate font-display text-base leading-snug text-fg transition-colors hover:text-accent"
        >
          {work.title}
        </Link>
      )}
      <p className="truncate text-fg-subtle">
        {mediumLabel(work.medium)}
        {work.year ? `, ${work.year}` : ''}
      </p>
      {work.lot ? (
        <button
          type="button"
          onClick={onLot}
          className="mt-1.5 flex max-w-full items-center gap-1.5 tabular-nums text-fg transition-colors hover:text-accent max-sm:mt-0 max-sm:py-1.5"
          title="Open the auction"
        >
          {line}
        </button>
      ) : (
        <p className="mt-1.5 flex items-center gap-1.5 text-fg">{line}</p>
      )}
      <Button
        size="sm"
        variant={work.hidden ? 'outline' : 'ghost-danger'}
        className="-ml-2 mt-1.5"
        onClick={onToggleHidden}
        aria-label={`${work.hidden ? 'Show again' : 'Hide'}: ${work.title}`}
      >
        <Icon name={work.hidden ? 'eye' : 'eyeOff'} className="size-4" />
        {work.hidden ? 'Show again' : 'Hide'}
      </Button>
    </div>
  );
}

/**
 * Every artwork hung on a gallery wall: each in a gilt frame at its own shape, the frames in a
 * row the same height, with a museum label beneath. A hidden work hangs turned to face the wall,
 * its reason on a tag. Click a frame to look closer.
 */
export function GalleryWall({ list, empty, onInspect, onArtist, onLot, onToggleHidden }) {
  if (list.status === 'loading' && !list.items.length) {
    return (
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/5] rounded-sm" />
        ))}
      </div>
    );
  }
  if (list.status === 'error' && !list.items.length) {
    return (
      <Alert>
        {list.error?.message || "Couldn't load the artworks."}{' '}
        <Button variant="ghost" size="sm" onClick={list.reload}>
          Try again
        </Button>
      </Alert>
    );
  }
  if (!list.items.length) {
    return (
      <p className="rounded-xl border border-dashed border-line-strong px-6 py-14 text-center text-fg-muted">{empty}</p>
    );
  }
  return (
    <div className="space-y-6">
      {/* a justified hang: each work grows in step with its shape, so a row's frames share a height */}
      <ul
        className="flex flex-wrap overflow-x-clip gap-x-6 gap-y-10 [--hang:150px] sm:gap-x-8 sm:[--hang:200px] xl:[--hang:230px]"
        data-reveal-stagger
      >
        {list.items.map((w, i) => {
          const ratio = frameRatio(w.image);
          return (
            <li
              key={w.id}
              className="min-w-0"
              style={{ flexGrow: ratio, flexBasis: `calc(${ratio} * var(--hang) + ${FRAME}px)` }}
            >
              {w.hidden ? (
                <FacingWall work={w} onInspect={() => onInspect(i)} />
              ) : (
                <Framed work={w} onInspect={() => onInspect(i)} />
              )}
              <WallLabel
                work={w}
                onArtist={() => onArtist(w)}
                onLot={() => onLot(w.lot.id)}
                onToggleHidden={() => onToggleHidden(w)}
              />
            </li>
          );
        })}
        {/* soaks up the last row's spare room, so its frames keep their height */}
        <li aria-hidden="true" className="grow-[999] basis-0" />
      </ul>
      <p className="text-center text-xs text-fg-subtle">
        Showing {list.items.length} of {list.meta?.total ?? list.items.length}
      </p>
      <LoadMore list={list} />
    </div>
  );
}
