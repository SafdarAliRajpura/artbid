import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { useAuth } from '@/hooks/useAuth';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { artworksApi } from '@/features/artworks/api';
import { Button } from '@/components/ui';
import { responsiveImage } from '@/lib/images';
import { paths } from '@/routes/paths';
import { cn } from '@/lib/cn';
import { CHAPTERS, FRAME_STYLES } from './story';
import { easeToward, offsetFor, panelAt, walkProgress } from './walk';
import { scrollBehavior } from '@/lib/motion';

const STICKY_TOP = 80; // matches top-20
const BACK_SPEED = 0.45; // the far wall drifts slower…
const FRONT_SPEED = 1.3; // …and the rope posts in front pass faster, for depth

// the wall's colour as you walk: charcoal → oxblood → teal → midnight → warm gold
const WALL = 'linear-gradient(90deg, #191612 0%, #2b1214 22%, #0f2526 44%, #12141f 66%, #241c10 88%, #1b150c 100%)';

function useWide() {
  const query = '(min-width: 768px)';
  const [wide, setWide] = useState(() => window.matchMedia?.(query).matches ?? true);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return undefined;
    const onChange = () => setWide(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return wide;
}

/** A framed artwork with its own track light. */
function FramedWork({ image, frame, wide, small = false }) {
  const style = FRAME_STYLES[frame];
  const aspect = image?.width && image?.height ? image.width / image.height : 0.8;
  return (
    <div className="relative flex shrink-0 justify-center">
      {/* track light above the frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[30%] left-1/2 h-[150%] w-[150%] -translate-x-1/2"
        style={{
          background: 'radial-gradient(45% 55% at 50% 30%, rgb(255 222 170 / 0.16), transparent 70%)',
        }}
      />
      <div
        className="relative shadow-[0_40px_70px_-25px_rgb(0_0_0/0.9)]"
        style={{ padding: style.width, background: style.moulding }}
      >
        <div
          style={{
            padding: style.mat,
            background: style.matColor || 'transparent',
            boxShadow: 'inset 0 0 0 1px rgb(255 240 210 / 0.25), inset 0 3px 8px rgb(0 0 0 / 0.45)',
          }}
        >
          <div
            className="overflow-hidden bg-black/40"
            style={{
              aspectRatio: aspect,
              height: small ? (wide ? '15vh' : '12vh') : wide ? 'min(52vh, 38rem)' : '24vh',
              maxWidth: small ? '13vw' : wide ? '40vw' : '74vw',
            }}
          >
            {image && (
              <img
                {...responsiveImage(image, { width: small ? 360 : 900 })}
                alt=""
                decoding="async"
                className="size-full object-cover"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Caption({ chapter }) {
  return (
    <div className="w-full max-w-md">
      <p
        aria-hidden="true"
        className="font-display text-5xl leading-none text-transparent [-webkit-text-stroke:1px_rgb(201_162_77/0.7)] sm:text-8xl"
      >
        {chapter.number}
      </p>
      <p className="eyebrow mt-2 text-accent sm:mt-4">{chapter.eyebrow}</p>
      <h2 className="mt-1.5 font-display text-2xl leading-tight text-fg sm:mt-2 sm:text-[2.6rem]">{chapter.title}</h2>
      {chapter.text && <p className="mt-3 text-sm leading-relaxed text-fg-muted sm:mt-4 sm:text-base">{chapter.text}</p>}
      {chapter.points && (
        <ul className="mt-3 space-y-2 sm:mt-5 sm:space-y-3">
          {chapter.points.map((point) => (
            <li key={point} className="flex gap-3 text-sm leading-snug text-fg-muted sm:text-base">
              <span aria-hidden="true" className="mt-[0.45rem] h-px w-4 shrink-0 bg-accent" />
              {point}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FinaleActions({ size = 'lg' }) {
  const { isAuthenticated } = useAuth();
  return (
    <div className="mt-7 flex flex-wrap gap-3">
      <Button as={Link} to={paths.auctions} size={size}>
        Explore live auctions
      </Button>
      <Button as={Link} to={isAuthenticated ? paths.gallery : paths.register} variant="secondary" size={size}>
        {isAuthenticated ? 'Enter the gallery' : 'Join ArtBid'}
      </Button>
    </div>
  );
}

/** Velvet rope: two brass posts and a sagging red rope (the front layer). */
function Rope() {
  return (
    <svg viewBox="0 0 260 120" className="h-full w-auto" aria-hidden="true">
      <defs>
        <linearGradient id="brass" x1="0" x2="1">
          <stop offset="0" stopColor="#7a5a22" />
          <stop offset="0.45" stopColor="#f1da98" />
          <stop offset="1" stopColor="#8a6a2c" />
        </linearGradient>
      </defs>
      <path d="M22 26 Q130 78 238 26" fill="none" stroke="#5a0f14" strokeWidth="7" strokeLinecap="round" />
      <path d="M22 26 Q130 78 238 26" fill="none" stroke="#8a1c22" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      {[22, 238].map((x) => (
        <g key={x}>
          <rect x={x - 3.5} y="22" width="7" height="92" rx="3" fill="url(#brass)" />
          <circle cx={x} cy="20" r="7" fill="url(#brass)" />
          <ellipse cx={x} cy="116" rx="16" ry="4" fill="url(#brass)" />
        </g>
      ))}
    </svg>
  );
}

/** The panels on the wall, in order: an opening title, one per chapter, and the finale. */
function Panels({ images, wide, vertical = false }) {
  const pick = (i) => (images.length ? images[i % images.length] : null);
  const panelClass = vertical
    ? 'flex flex-col gap-8 rounded-3xl border border-line bg-surface/40 p-6 sm:p-10'
    : cn('flex h-full shrink-0 items-center', wide ? 'gap-16 px-[6vw]' : 'w-[90vw] flex-col justify-start gap-5 px-[6vw] pt-20');

  return (
    <>
      <div data-panel className={cn(panelClass, !vertical && (wide ? 'w-[64vw]' : 'w-[88vw]'))}>
        <div className={cn(!vertical && wide && 'pl-[4vw]')}>
          <p className="eyebrow text-accent">The ArtBid story</p>
          <p className="mt-4 font-display text-5xl leading-[1.02] text-fg sm:text-7xl">
            Five works.
            <br />
            <span className="gilded italic">One idea.</span>
          </p>
          <p className="mt-5 max-w-sm text-fg-muted">
            Walk along the wall. Each piece tells part of why ArtBid exists and how it works.
          </p>
          {!vertical && (
            <p className="mt-8 flex items-center gap-3 text-sm text-fg-subtle">
              <span className="h-px w-10 bg-accent" />
              Scroll to walk the gallery
            </p>
          )}
        </div>
      </div>

      {CHAPTERS.map((chapter, i) => (
        <div data-panel key={chapter.key} className={panelClass}>
          <FramedWork image={pick(i)} frame={chapter.frame} wide={wide} />
          <Caption chapter={chapter} />
        </div>
      ))}

      <div data-panel className={cn(panelClass, !vertical && wide && 'flex-col items-start justify-center gap-10 pr-[8vw]')}>
        <div className="max-w-md">
          <p className="eyebrow text-accent">The last wall</p>
          <h2 className="mt-3 font-display text-5xl leading-tight text-fg sm:text-6xl">Your turn</h2>
          <p className={cn('mt-4 text-fg-muted', !wide && !vertical && 'hidden')}>
            Somewhere in the collection is a piece waiting for you. Step into the gallery, follow the light, and bid the moment it
            speaks to you.
          </p>
          <FinaleActions size={wide || vertical ? 'lg' : 'md'} />
        </div>
        {(wide || vertical) && (
          <div className="flex items-end gap-4">
            {[5, 6, 7].map((n) => (
              <FramedWork key={n} image={pick(n)} frame={n === 6 ? 'gold' : 'black'} wide small />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

/**
 * The About page's gallery walk: scrolling down glides you sideways along one long wall of
 * framed artworks. Smoothness first: one track moved with a GPU transform (no React re-render
 * while scrolling), two depth layers at other speeds, and gentle easing.
 */
export function GalleryWalk() {
  const reducedMotion = usePrefersReducedMotion();
  const wide = useWide();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const trackRef = useRef(null);
  const backRef = useRef(null);
  const frontRef = useRef(null);
  const barRef = useRef(null);
  const geo = useRef({ distance: 0, stageWidth: 0, panels: [] });
  const [active, setActive] = useState(0);
  const works = useAsync(
    (signal) =>
      artworksApi
        .list({ sort: 'newest', limit: 12 }, signal)
        .then((r) => r.items.map((w) => w.coverImage ?? w.images?.[0]).filter(Boolean)),
    []
  );
  const images = works.data ?? [];

  // measure the wall; the section is exactly as tall as the walk is long (1 px scroll = 1 px walk)
  useLayoutEffect(() => {
    if (reducedMotion) return undefined;
    const measure = () => {
      const stage = stageRef.current;
      const track = trackRef.current;
      const section = sectionRef.current;
      if (!stage || !track || !section) return;
      const stageWidth = stage.clientWidth;
      const distance = Math.max(0, track.scrollWidth - stageWidth);
      geo.current = {
        distance,
        stageWidth,
        panels: [...track.querySelectorAll('[data-panel]')].map((el) => ({ left: el.offsetLeft, width: el.offsetWidth })),
      };
      section.style.height = `${distance + stage.clientHeight}px`;
      backRef.current.style.width = `${stageWidth + distance * BACK_SPEED + 40}px`;
      frontRef.current.style.width = `${stageWidth + distance * FRONT_SPEED + 40}px`;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stageRef.current);
    observer.observe(trackRef.current);
    return () => observer.disconnect();
  }, [reducedMotion, wide, images.length]);

  // scroll → target offset; a small loop eases toward it and moves the layers
  useEffect(() => {
    if (reducedMotion) return undefined;
    let current = 0;
    let target = 0;
    let frame = 0;
    let lastActive = -1;

    const paint = () => {
      const { distance, stageWidth, panels } = geo.current;
      current = easeToward(current, target);
      trackRef.current.style.transform = `translate3d(${-current}px, 0, 0)`;
      backRef.current.style.transform = `translate3d(${-current * BACK_SPEED}px, 0, 0)`;
      frontRef.current.style.transform = `translate3d(${-current * FRONT_SPEED}px, 0, 0)`;
      const progress = distance ? current / distance : 0;
      barRef.current.style.transform = `scaleX(${progress})`;
      const index = panelAt(current, panels, stageWidth);
      if (index !== lastActive) {
        lastActive = index;
        setActive(index);
      }
      frame = current === target ? 0 : requestAnimationFrame(paint);
    };
    const onScroll = () => {
      const section = sectionRef.current;
      const stage = stageRef.current;
      if (!section || !stage) return;
      const rect = section.getBoundingClientRect();
      target = walkProgress(rect.top, STICKY_TOP, rect.height, stage.clientHeight) * geo.current.distance;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  const goTo = (index) => {
    const { panels, stageWidth, distance } = geo.current;
    const panel = panels[index];
    const section = sectionRef.current;
    if (!panel || !section) return;
    const top = section.getBoundingClientRect().top + window.scrollY - STICKY_TOP;
    window.scrollTo({ top: top + offsetFor(panel, stageWidth, distance), behavior: scrollBehavior() });
  };

  if (reducedMotion) {
    return (
      <div data-theme="night" className="space-y-6 text-fg">
        <Panels images={images} wide={wide} vertical />
      </div>
    );
  }

  const marks = ['Start', ...CHAPTERS.map((c) => c.eyebrow), 'Your turn'];

  return (
    <section
      ref={sectionRef}
      aria-label="The ArtBid story, a walk along the gallery wall"
      className="relative"
      style={{ height: '500vh' }}
    >
      <div
        ref={stageRef}
        data-theme="night"
        className="sticky top-20 h-[calc(100dvh-6rem)] overflow-hidden rounded-3xl border border-line bg-[#120f0c] text-fg"
      >
        {/* far wall: colour shifting room to room, picture rail and sconce light pools */}
        <div
          ref={backRef}
          aria-hidden="true"
          className="absolute inset-y-0 left-0 will-change-transform"
          style={{
            backgroundImage: `linear-gradient(180deg, transparent 13%, rgb(201 162 77 / 0.35) 13.2%, transparent 13.5%), radial-gradient(closest-side, rgb(255 214 160 / 0.10), transparent), ${WALL}`,
            backgroundSize: '100% 100%, 640px 70%, 100% 100%',
            backgroundRepeat: 'no-repeat, repeat-x, no-repeat',
            backgroundPosition: '0 0, 0 -10%, 0 0',
          }}
        />

        {/* the wall with the art (and the floor, which moves with it) */}
        <div ref={trackRef} className="absolute inset-y-0 left-0 flex will-change-transform">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[13%] border-t border-black/50"
            style={{
              background:
                'repeating-linear-gradient(90deg, transparent 0 180px, rgb(0 0 0 / 0.25) 180px 182px), linear-gradient(180deg, #2a1d12, #120c07)',
            }}
          />
          <Panels images={images} wide={wide} />
        </div>

        {/* velvet ropes passing in front */}
        <div
          ref={frontRef}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[1.5%] left-0 h-[12%] will-change-transform"
        >
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="absolute bottom-0 h-full" style={{ left: `${420 + i * 1150}px` }}>
              <Rope />
            </div>
          ))}
        </div>

        {/* soft gallery vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(120% 90% at 50% 45%, transparent 55%, rgb(0 0 0 / 0.55))' }}
        />

        {/* progress along the wall, with a mark per chapter */}
        <div className="absolute inset-x-5 top-4 z-10 sm:inset-x-10 sm:top-6">
          <div className="relative h-px bg-white/15">
            <div ref={barRef} className="absolute inset-0 origin-left bg-accent" style={{ transform: 'scaleX(0)' }} />
          </div>
          <div className="mt-2.5 flex justify-between">
            {marks.map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => goTo(i)}
                className={cn(
                  'text-2xs uppercase tracking-[0.16em] transition-colors duration-300',
                  active === i ? 'text-accent' : 'text-white/45 hover:text-white/80',
                  i > 0 && i < marks.length - 1 && 'max-sm:hidden'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
