import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button, SectionHeading } from '@/components/ui';
import { ArtworkStatusBadge } from '@/features/artworks/ArtworkStatusBadge';
import { mediumLabel } from '@/lib/media';
import { paths } from '@/routes/paths';
import {
  clampIndex,
  frameOpacity,
  frameRotation,
  frameSize,
  nextAutoplayIndex,
  relativeAngle,
  sceneRotation,
  wallLayout,
} from './wallGeometry';

const AUTOPLAY_MS = 4500;
const DRAG_THRESHOLD_PX = 6;

const GOLD_FRAME = 'linear-gradient(135deg, #e9cf8f, #c9a24d 35%, #85672c 68%, #c9a24d)';
const ROOM_WALL = 'radial-gradient(120% 75% at 50% 30%, #202028 0%, #131318 55%, #0b0b0d 100%)';

function useElementWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

function usePrefersReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia?.(query).matches ?? false);

  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return undefined;
    const onChange = () => setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useInView(ref) {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return inView;
}

function ArrowButton({ direction, onClick, disabled }) {
  const isPrev = direction === 'prev';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={isPrev ? 'Previous artwork' : 'Next artwork'}
      className={`absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-line-strong bg-canvas/70 text-fg backdrop-blur-md transition-[opacity,color,border-color] duration-200 hover:border-accent/60 hover:text-accent disabled:pointer-events-none disabled:opacity-30 ${
        isPrev ? 'left-3 sm:left-5' : 'right-3 sm:right-5'
      }`}
    >
      <span aria-hidden="true" className="text-lg leading-none">
        {isPrev ? '←' : '→'}
      </span>
    </button>
  );
}

function WallFrame({ artwork, index, active, layout, onSelect }) {
  const angle = relativeAngle(index, active, layout.step);
  const opacity = frameOpacity(angle);
  const isActive = index === Math.round(active);
  const { width, height } = frameSize(artwork, layout);
  const cover = artwork.coverImage ?? artwork.images?.[0];
  const framePad = Math.max(4, Math.round(height * 0.04));
  const matPad = Math.max(3, Math.round(height * 0.045));
  const plaqueVisible = Math.abs(angle) < layout.step * 1.6;

  return (
    <div
      className="absolute"
      aria-hidden={opacity === 0 || undefined}
      style={{
        left: -width / 2,
        top: -height / 2,
        width,
        height,
        transform: `rotateY(${frameRotation(index, layout.step)}deg) translateZ(${-layout.radius}px)`,
        opacity,
        visibility: opacity === 0 ? 'hidden' : 'visible',
        transition: 'opacity 400ms ease',
      }}
    >
      {/* gallery spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2"
        style={{
          top: -height * 0.7,
          width: width * 1.9,
          height: height * 1.3,
          background: 'radial-gradient(ellipse 50% 60% at 50% 0%, rgb(243 227 184 / 0.16), transparent 75%)',
        }}
      />

      <Link
        to={paths.artwork(artwork.id)}
        data-wall-index={index}
        tabIndex={isActive ? 0 : -1}
        draggable={false}
        onClick={(event) => {
          if (!isActive) {
            event.preventDefault();
            onSelect(index);
          }
        }}
        aria-label={`${artwork.title} by ${artwork.profile?.displayName ?? 'unknown artist'}`}
        className="relative block size-full rounded-[2px] transition-shadow duration-300 hover:shadow-glow focus-visible:shadow-glow"
        style={{
          padding: framePad,
          background: GOLD_FRAME,
          boxShadow: '0 22px 40px -14px rgb(0 0 0 / 0.85)',
        }}
      >
        <span className="block size-full bg-paper-100" style={{ padding: matPad }}>
          {cover && (
            <img
              src={cover.url}
              alt=""
              draggable={false}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          )}
        </span>
      </Link>

      {/* wall plaque */}
      <div
        className="pointer-events-none absolute inset-x-0 text-center transition-opacity duration-300"
        style={{ top: height + Math.max(8, height * 0.07), opacity: plaqueVisible ? 1 : 0 }}
      >
        <p className="truncate font-display leading-tight text-fg" style={{ fontSize: Math.max(11, height * 0.075) }}>
          {artwork.title}
        </p>
        <p className="truncate text-fg-subtle" style={{ fontSize: Math.max(9, height * 0.05) }}>
          {artwork.profile?.displayName}
        </p>
      </div>
    </div>
  );
}

/** An inside-the-room 3D wall of framed artworks you can walk along with arrows, drag, swipe or keys. */
export function GalleryWall({ artworks }) {
  const [stageRef, width] = useElementWidth();
  const reducedMotion = usePrefersReducedMotion();
  const inView = useInView(stageRef);
  const count = artworks.length;

  const [active, setActive] = useState(() => Math.floor(count / 2));
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  // Once the visitor drives the wall themselves, autoplay stops for good.
  const [userTookOver, setUserTookOver] = useState(false);
  const drag = useRef(null);
  const direction = useRef(1);

  const layout = useMemo(() => (width ? wallLayout(width) : null), [width]);
  const current = artworks[Math.round(clampIndex(active, count))];

  const goTo = useCallback(
    (index) => {
      const next = Math.round(clampIndex(index, count));
      setUserTookOver(true);
      setActive(next);
      const art = artworks[next];
      if (art) setAnnouncement(`${next + 1} of ${count}: ${art.title} by ${art.profile?.displayName ?? 'unknown artist'}`);
    },
    [artworks, count]
  );

  // Keep the index valid if the list shrinks.
  useEffect(() => {
    setActive((a) => Math.round(clampIndex(a, count)));
  }, [count]);

  // Gentle autoplay: only while visible and untouched, never with reduced motion.
  const paused = userTookOver || dragging || hovered || focused || !inView || reducedMotion || count < 2;
  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setActive((a) => {
        const next = nextAutoplayIndex(Math.round(a), direction.current, count);
        direction.current = next.direction;
        return next.index;
      });
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [paused, count]);

  if (count < 3) return null;

  const pxPerStep = layout ? layout.radius * ((layout.step * Math.PI) / 180) * 0.85 : 1;

  const onPointerDown = (event) => {
    if (event.button !== 0) return;
    drag.current = { x: event.clientX, start: active, moved: false, pointerId: event.pointerId };
  };

  const onPointerMove = (event) => {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x;
    if (!d.moved && Math.abs(dx) < DRAG_THRESHOLD_PX) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      setUserTookOver(true);
      event.currentTarget.setPointerCapture?.(d.pointerId);
    }
    // Allow a little rubber-band past either end.
    setActive(Math.min(count - 0.65, Math.max(-0.35, d.start - dx / pxPerStep)));
  };

  const endDrag = () => {
    const d = drag.current;
    if (!d) return;
    if (d.moved) {
      setDragging(false);
      setActive((a) => {
        const next = Math.round(clampIndex(a, count));
        const art = artworks[next];
        if (art) setAnnouncement(`${next + 1} of ${count}: ${art.title}`);
        return next;
      });
      // Keep `moved` so the click that follows the drag is swallowed.
      setTimeout(() => {
        drag.current = null;
      }, 0);
    } else {
      drag.current = null;
    }
  };

  const onKeyDown = (event) => {
    const targets = { ArrowLeft: Math.round(active) - 1, ArrowRight: Math.round(active) + 1, Home: 0, End: count - 1 };
    if (!(event.key in targets)) return;
    event.preventDefault();
    const next = Math.round(clampIndex(targets[event.key], count));
    goTo(next);
    // If a frame had focus, move focus with the wall so Enter opens the centred artwork.
    if (event.target !== event.currentTarget) {
      const stage = event.currentTarget;
      setTimeout(() => stage.querySelector(`[data-wall-index="${next}"]`)?.focus({ preventScroll: true }), 0);
    }
  };

  const rounded = Math.round(clampIndex(active, count));

  return (
    <section className="space-y-8">
      <SectionHeading
        eyebrow="Step inside"
        title="Walk the gallery"
        description="Drag, swipe or use the arrows to stroll past the newest pieces. Click a frame to step closer."
        action={
          <Button as={Link} to={paths.gallery} variant="ghost">
            Full gallery →
          </Button>
        }
      />

      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="3D gallery wall. Use the left and right arrow keys to move between artworks."
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={(event) => {
          if (drag.current?.moved) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
        className={`relative touch-pan-y select-none overflow-hidden rounded-2xl border border-line focus-visible:outline-2 focus-visible:outline-offset-4 ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{ height: layout?.stageHeight ?? 420, background: ROOM_WALL }}
      >
        {/* floor and skirting */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] border-t border-white/[0.06] bg-gradient-to-b from-black/10 to-black/70" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[6%] left-1/2 h-[16%] w-[60%] -translate-x-1/2 rounded-[50%] blur-2xl"
          style={{ background: 'rgb(201 162 77 / 0.08)' }}
        />

        {layout && (
          <div className="absolute inset-0" style={{ perspective: `${layout.perspective}px`, perspectiveOrigin: '50% 42%' }}>
            <div
              className="absolute left-1/2 top-[42%] size-0"
              style={{
                transformStyle: 'preserve-3d',
                transform: `translateZ(${layout.radius}px) rotateY(${sceneRotation(active, layout.step)}deg)`,
                transition: dragging || reducedMotion ? 'none' : 'transform 950ms var(--ease-gallery)',
              }}
            >
              {artworks.map((artwork, index) => (
                <WallFrame
                  key={artwork.id}
                  artwork={artwork}
                  index={index}
                  active={active}
                  layout={layout}
                  onSelect={goTo}
                />
              ))}
            </div>
          </div>
        )}

        <ArrowButton direction="prev" onClick={() => goTo(rounded - 1)} disabled={rounded <= 0} />
        <ArrowButton direction="next" onClick={() => goTo(rounded + 1)} disabled={rounded >= count - 1} />

        {/* progress */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-4 flex justify-center">
          <div className="h-px w-40 overflow-hidden bg-white/10">
            <div
              className="h-full bg-accent transition-[width] duration-500 ease-gallery"
              style={{ width: `${((rounded + 1) / count) * 100}%` }}
            />
          </div>
        </div>

        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
      </div>

      {current && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="eyebrow tabular-nums text-fg-subtle">
              {String(rounded + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </p>
            <p className="mt-2 truncate font-display text-3xl leading-tight">{current.title}</p>
            <p className="mt-1 text-sm text-fg-muted">
              by {current.profile?.displayName} · {mediumLabel(current.medium)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {current.status !== 'available' && <ArtworkStatusBadge status={current.status} />}
            <Button as={Link} to={paths.artwork(current.id)} variant="secondary">
              View artwork →
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
