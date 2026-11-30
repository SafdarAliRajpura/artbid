import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { useAuth } from '@/hooks/useAuth';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { artworksApi } from '@/features/artworks/api';
import { Button } from '@/components/ui';
import { responsiveImage } from '@/lib/images';
import { paths } from '@/routes/paths';
import { cn } from '@/lib/cn';
import { FRAMES, ROOMS } from './rooms';
import { ZOOM, depthAt, presence, progressForRoom, roomScale, scrollProgress, visibleRooms } from './zoom';

const STICKY_TOP = 80; // matches top-20
const COUNT = ROOMS.length;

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

/** The words on a room's wall: eyebrow, title, then a paragraph or a few points. */
function LabelText({ room, compact = false }) {
  return (
    <>
      <p className="eyebrow text-accent">{room.eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl leading-tight text-fg sm:text-4xl">{room.title}</h2>
      {room.text && !compact && <p className="mt-3 text-sm leading-relaxed text-fg-muted sm:text-base">{room.text}</p>}
      {room.points && (
        <ul className="mt-4 space-y-2.5">
          {room.points.map((point) => (
            <li key={point} className="flex gap-3 text-sm leading-snug text-fg-muted sm:text-base">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
              {point}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function FinaleActions({ size = 'lg' }) {
  const { isAuthenticated } = useAuth();
  return (
    <div className="mt-6 flex flex-wrap gap-2.5 sm:gap-3">
      <Button as={Link} to={paths.auctions} size={size}>
        Explore live auctions
      </Button>
      {isAuthenticated ? (
        <Button as={Link} to={paths.gallery} variant="secondary" size={size}>
          Enter the gallery
        </Button>
      ) : (
        <Button as={Link} to={paths.register} variant="secondary" size={size}>
          Join ArtBid
        </Button>
      )}
    </div>
  );
}

/**
 * One room: a wall with a spotlight, a frame whose canvas is exactly 1/ZOOM of the room (the next
 * room is drawn on top of that spot), and a museum label. Everything is laid out at full stage size
 * and scaled as one, so nested rooms always line up.
 */
function Room({ room, index, p, wide, artwork }) {
  const frame = FRAMES[room.frame];
  const inset = frame.frame + frame.mat;
  const here = presence(index, p);
  const canvas = `100% / ${ZOOM}`;
  const labelStyle = wide
    ? {
        left: `calc(50% + ${canvas} / 2 + ${inset + 44}px)`,
        top: '50%',
        width: `min(30rem, calc(50% - ${canvas} / 2 - ${inset + 80}px))`,
        transform: `translate(${(1 - here) * 28}px, -50%)`,
      }
    : {
        left: '50%',
        top: `calc(50% + ${canvas} / 2 + ${inset + 22}px)`,
        width: '86%',
        transform: `translate(-50%, ${(1 - here) * 18}px)`,
      };

  return (
    <div
      data-theme={room.theme}
      className="absolute inset-0 origin-center overflow-hidden"
      style={{
        zIndex: index + 1,
        transform: `scale(${roomScale(index, p)})`,
        background: `radial-gradient(55% 50% at 50% 36%, rgb(${room.light} / ${0.08 + 0.16 * here}), transparent 72%), linear-gradient(180deg, ${room.wall[0]}, ${room.wall[1]})`,
        boxShadow: 'inset 0 0 90px rgb(0 0 0 / 0.55)',
      }}
    >
      {/* floor and skirting */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[12%] border-t border-black/30 bg-gradient-to-b from-black/30 to-black/60"
      />
      {/* the spotlight warms up as you arrive */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-0 h-[58%] w-[48%] -translate-x-1/2"
        style={{
          clipPath: 'polygon(45% 0, 55% 0, 100% 100%, 0 100%)',
          background: `linear-gradient(180deg, rgb(${room.light} / 0.26), rgb(${room.light} / 0))`,
          opacity: 0.25 + 0.75 * here,
        }}
      />

      {/* the frame; its canvas is the next room (or, in the finale, a real artwork) */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 shadow-[0_34px_70px_-24px_rgb(0_0_0/0.85)]"
        style={{
          width: `calc(${canvas} + ${inset * 2}px)`,
          height: `calc(${canvas} + ${inset * 2}px)`,
          padding: frame.frame,
          background: frame.edge,
          backgroundSize: '220% 220%',
          backgroundPosition: `${30 + (p - index) * 40}% 50%`, // light slides across the gold
        }}
      >
        <div
          className="size-full"
          style={{
            padding: frame.mat,
            background: frame.matColor || 'transparent',
            boxShadow: frame.bevel ? 'inset 0 0 0 1px rgb(255 240 200 / 0.35), inset 0 3px 8px rgb(0 0 0 / 0.5)' : undefined,
          }}
        >
          {room.finale && (
            <div className="size-full overflow-hidden bg-surface-sunken">
              {artwork && <img {...responsiveImage(artwork, { width: 900 })} alt="" className="size-full object-cover" />}
            </div>
          )}
        </div>
      </div>

      {/* the museum label */}
      <div
        className="absolute"
        style={{ ...labelStyle, opacity: here ** 1.4, pointerEvents: here > 0.6 ? 'auto' : 'none' }}
        aria-hidden={here < 0.5 ? 'true' : undefined}
      >
        <LabelText room={room} compact={room.finale && !wide} />
        {room.finale && <FinaleActions size={wide ? 'lg' : 'md'} />}
      </div>
    </div>
  );
}

/** For reduced motion: the same rooms as a calm list of framed cards. */
function StaticRooms({ artwork }) {
  return (
    <div className="space-y-6">
      {ROOMS.map((room) => {
        const frame = FRAMES[room.frame];
        return (
          <article
            key={room.key}
            data-theme={room.theme}
            className="grid items-center gap-6 overflow-hidden rounded-3xl border border-line p-6 sm:grid-cols-[12rem_1fr] sm:p-8"
            style={{ background: `linear-gradient(180deg, ${room.wall[0]}, ${room.wall[1]})` }}
          >
            <div
              aria-hidden="true"
              className="mx-auto aspect-[4/3] w-48"
              style={{ padding: frame.frame / 2, background: frame.edge }}
            >
              <div className="size-full" style={{ padding: frame.mat / 2, background: frame.matColor || 'transparent' }}>
                <div
                  className="size-full"
                  style={{ background: `radial-gradient(circle at 50% 35%, rgb(${room.light} / 0.35), rgb(0 0 0 / 0.6))` }}
                >
                  {room.finale && artwork && (
                    <img {...responsiveImage(artwork, { width: 300 })} alt="" className="size-full object-cover" />
                  )}
                </div>
              </div>
            </div>
            <div>
              <LabelText room={room} />
              {room.finale && <FinaleActions />}
            </div>
          </article>
        );
      })}
    </div>
  );
}

/**
 * "Through the frame": a pinned stage where scrolling zooms into each room's painting, and the
 * painting turns out to be the next room. A rail on the left jumps between rooms.
 */
export function FrameJourney() {
  const reducedMotion = usePrefersReducedMotion();
  const wide = useWide();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const [p, setP] = useState(0);
  const art = useAsync(
    (signal) =>
      artworksApi.list({ sort: 'newest', limit: 6 }, signal).then((r) => {
        const work = r.items.find((w) => w.coverImage ?? w.images?.[0]);
        return work ? (work.coverImage ?? work.images[0]) : null;
      }),
    []
  );
  const artwork = art.data ?? null;

  useEffect(() => {
    if (reducedMotion) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      const stage = stageRef.current;
      if (!section || !stage) return;
      const rect = section.getBoundingClientRect();
      setP(depthAt(scrollProgress(rect.top - STICKY_TOP, rect.height, stage.offsetHeight), COUNT));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  const goTo = (k) => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;
    const travel = section.offsetHeight - stage.offsetHeight;
    const top = section.getBoundingClientRect().top + window.scrollY - STICKY_TOP;
    window.scrollTo({ top: top + travel * progressForRoom(k, COUNT), behavior: 'smooth' });
  };

  if (reducedMotion) return <StaticRooms artwork={artwork} />;

  const between = p - Math.floor(p); // 0 while resting, rising through a zoom
  const sway = Math.sin(between * Math.PI) * (Math.floor(p) % 2 ? 1.6 : -1.6);
  const current = Math.round(p);

  return (
    <section
      ref={sectionRef}
      aria-label="The story of ArtBid, room by room"
      className="relative"
      style={{ height: `${(COUNT - 0.4) * 115 + 100}vh` }}
    >
      {/* everything the rooms say, for screen readers (the stage itself is visual) */}
      <div className="sr-only">
        {ROOMS.map((room) => (
          <div key={room.key}>
            <LabelText room={room} />
          </div>
        ))}
      </div>

      <div
        ref={stageRef}
        className="sticky top-20 h-[calc(100dvh-6rem)] overflow-hidden rounded-3xl border border-line bg-black"
        style={{ perspective: '1800px' }}
      >
        <div className="absolute inset-0" style={{ transform: `rotateY(${sway}deg) rotateX(${sway * -0.35}deg)` }}>
          {visibleRooms(p, COUNT).map((k) => (
            <Room key={ROOMS[k].key} room={ROOMS[k]} index={k} p={p} wide={wide} artwork={artwork} />
          ))}
        </div>

        {/* the rail: one small frame per room */}
        <nav aria-label="Rooms" className="absolute left-4 top-1/2 z-50 flex -translate-y-1/2 flex-col gap-2.5 sm:left-6">
          {ROOMS.map((room, k) => (
            <button
              key={room.key}
              type="button"
              onClick={() => goTo(k)}
              aria-label={`Go to ${room.eyebrow}`}
              aria-current={current === k ? 'step' : undefined}
              className={cn(
                'size-3.5 rounded-[2px] border transition-all duration-300 ease-gallery',
                current === k ? 'scale-125 border-accent bg-accent/70' : 'border-white/40 bg-black/20 hover:border-accent'
              )}
            />
          ))}
        </nav>

        {/* scroll hint, only at the start */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-4 z-50 flex flex-col items-center gap-1 text-xs tracking-wide text-white/70 md:bottom-5 md:top-auto"
          style={{ opacity: Math.max(0, 1 - p * 4) }}
        >
          Scroll to step through the frame
          <svg
            viewBox="0 0 24 24"
            className="size-4 motion-safe:animate-bounce"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
          </svg>
        </div>
      </div>
    </section>
  );
}
