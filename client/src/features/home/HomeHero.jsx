import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button, Price } from '@/components/ui';
import { CompactCountdown } from '@/features/auctions/Countdown';
import { useElementSize } from '@/hooks/useElementSize';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { cn } from '@/lib/cn';
import { paths } from '@/routes/paths';
import {
  COMPACT_BREAKPOINT,
  RAIL_Y,
  artworkAspect,
  lerp,
  lightPath,
  marqueeDuration,
  parallaxInput,
  pickHangingWorks,
  slotsFor,
} from './heroScene';
import { responsiveImage } from '@/lib/images';
import { artLinkProps } from '@/lib/viewTransition';

const IDLE_AFTER_MS = 2500;
const EASE = 0.075;

/**
 * Drives the room's light and parallax without re-rendering React: writes
 * --lx/--ly (spotlight position) and --mx/--my (parallax, −1…1) on the room element.
 * The light follows the pointer; when idle (or on touch screens) it drifts on its own.
 */
function useGalleryLight(roomRef, reducedMotion) {
  useEffect(() => {
    const room = roomRef.current;
    if (!room) return undefined;

    const write = (x, y) => {
      room.style.setProperty('--lx', `${(x * 100).toFixed(2)}%`);
      room.style.setProperty('--ly', `${(y * 100).toFixed(2)}%`);
      room.style.setProperty('--mx', parallaxInput(x).toFixed(4));
      room.style.setProperty('--my', parallaxInput(y).toFixed(4));
    };

    if (reducedMotion) {
      write(0.5, 0.38);
      return undefined;
    }

    const target = { x: 0.5, y: 0.38 };
    const light = { x: 0.5, y: 0.38 };
    let lastPointer = -Infinity;
    let frame = 0;
    let running = false;

    const onMove = (event) => {
      const rect = room.getBoundingClientRect();
      target.x = (event.clientX - rect.left) / rect.width;
      target.y = (event.clientY - rect.top) / rect.height;
      lastPointer = performance.now();
    };
    const onLeave = () => {
      lastPointer = -Infinity;
    };

    const tick = (now) => {
      if (now - lastPointer > IDLE_AFTER_MS) Object.assign(target, lightPath(now));
      light.x = lerp(light.x, target.x, EASE);
      light.y = lerp(light.y, target.y, EASE);
      write(light.x, light.y);
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (running) return;
      running = true;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    // Only animate while the hero is on screen.
    const observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    observer.observe(room);
    room.addEventListener('pointermove', onMove);
    room.addEventListener('pointerleave', onLeave);
    write(light.x, light.y);

    return () => {
      stop();
      observer.disconnect();
      room.removeEventListener('pointermove', onMove);
      room.removeEventListener('pointerleave', onLeave);
    };
  }, [roomRef, reducedMotion]);
}

function HangingFrame({ artwork, slot, index, room, compact, auction }) {
  const cover = artwork.coverImage ?? artwork.images?.[0];
  const aspect = artworkAspect(artwork);
  const width = (slot.w / 100) * room.width;
  const height = width / aspect;
  // Top-row frames hang from the picture rail; lower ones from a short wire on a nail,
  // so no wire ever crosses another painting.
  const fromRail = slot.y < 30;
  const wire = fromRail ? Math.max(0, ((slot.y - RAIL_Y) / 100) * room.height) : Math.min(28, room.height * 0.035);
  const pad = Math.max(3, Math.round(width * 0.035));
  const mat = Math.max(3, Math.round(width * 0.05));
  const isLive = auction?.status === 'live';
  const to = auction ? paths.auction(auction.id) : paths.artwork(artwork.id);

  return (
    // 1. position + parallax (driven by --mx / --my)
    <div
      className={cn('absolute', !compact && 'hover:z-20 focus-within:z-20')}
      style={{
        left: `${slot.x}%`,
        top: `${slot.y}%`,
        width,
        transform: `translate3d(calc(var(--mx, 0) * ${(-26 * slot.depth).toFixed(1)}px), calc(var(--my, 0) * ${(-16 * slot.depth).toFixed(1)}px), 0)`,
      }}
    >
      {/* 2. hang-in entrance */}
      <div className="origin-top motion-safe:animate-hang-in" style={{ animationDelay: `${180 + index * 110}ms` }}>
        {/* 3. hang angle */}
        <div className="group relative" style={{ transform: `rotate(${slot.rot}deg)` }}>
          {/* hanging wire up to the picture rail */}
          {wire > 4 && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full left-0 overflow-visible"
              width={width}
              height={wire}
            >
              <path
                d={`M ${width * 0.2} ${wire} L ${width / 2} 0 L ${width * 0.8} ${wire}`}
                fill="none"
                stroke="rgb(201 162 77 / 0.28)"
                strokeWidth="1"
              />
              {!fromRail && <circle cx={width / 2} cy={0} r="2.2" fill="rgb(201 162 77 / 0.55)" />}
            </svg>
          )}

          <Link
            to={to}
            {...artLinkProps(cover)}
            tabIndex={compact ? -1 : undefined}
            aria-hidden={compact || undefined}
            aria-label={compact ? undefined : `${artwork.title} by ${artwork.profile?.displayName ?? 'unknown artist'}`}
            className={cn(
              'frame-gold block rounded-[2px] transition-[transform,box-shadow] duration-500 ease-gallery',
              compact ? 'pointer-events-none' : 'hover:-translate-y-1.5 hover:scale-[1.06] focus-visible:scale-[1.06]'
            )}
            style={{
              padding: pad,
              boxShadow: '0 26px 44px -18px rgb(0 0 0 / 0.9), 0 0 0 1px rgb(0 0 0 / 0.4)',
            }}
          >
            <span className="block bg-paper-100" style={{ padding: mat }}>
              <img
                {...responsiveImage(cover, { width: Math.round(width) })}
                alt=""
                draggable={false}
                decoding="async"
                fetchPriority={index < 2 ? 'high' : undefined}
                className="block w-full object-cover"
                style={{ height: height - 2 * (pad + mat) }}
              />
            </span>
          </Link>

          {auction && !compact && (
            <span className="pointer-events-none absolute -top-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong bg-canvas/85 px-2.5 py-1 text-2xs font-semibold uppercase tracking-wider text-fg backdrop-blur-md">
              {isLive && <span className="size-1.5 rounded-full bg-live motion-safe:animate-live-pulse" aria-hidden="true" />}
              {isLive ? 'Live' : 'Soon'}
              <Price value={auction.bidCount ? auction.currentPrice : auction.startingPrice} size="sm" tone="accent" />
            </span>
          )}

          {/* museum label, revealed on hover */}
          {!compact && (
            <div className="pointer-events-none absolute left-1/2 top-full mt-3 w-max max-w-[14rem] -translate-x-1/2 translate-y-1 rounded-md bg-canvas/85 px-3 py-2 text-center opacity-0 shadow-card backdrop-blur-md transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
              <p className="truncate font-display text-base leading-tight text-fg">{artwork.title}</p>
              <p className="truncate text-xs text-fg-subtle">{artwork.profile?.displayName}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TickerItem({ auction }) {
  const live = auction.status === 'live';
  return (
    <Link
      to={paths.auction(auction.id)}
      className="flex shrink-0 items-center gap-3 px-6 text-sm text-fg-muted transition-colors hover:text-fg"
    >
      <span className={cn('flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider', live ? 'text-live' : 'text-info')}>
        <span className={cn('size-1.5 rounded-full', live ? 'bg-live' : 'bg-info')} aria-hidden="true" />
        {live ? 'Live' : 'Opens soon'}
      </span>
      <span className="font-display text-base text-fg">{auction.artwork?.title}</span>
      <span className="text-fg-subtle">{auction.profile?.displayName}</span>
      <Price value={auction.bidCount ? auction.currentPrice : auction.startingPrice} size="sm" tone={live ? 'accent' : 'default'} />
      <span className="text-xs text-fg-subtle">
        {live ? 'ends in ' : 'opens in '}
        <CompactCountdown target={live ? auction.endTime : auction.startTime} overText="now" className="text-fg-muted" />
      </span>
      <span aria-hidden="true" className="pl-3 text-accent/50">◆</span>
    </Link>
  );
}

function AuctionTicker({ auctions }) {
  // Moving content must be pausable (WCAG 2.2.2); hover/focus pauses it too, but touch screens need a button.
  const [paused, setPaused] = useState(false);
  if (!auctions.length) return null;
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 flex items-stretch border-t border-white/[0.06] bg-canvas/60 backdrop-blur-md">
      <div className="group flex min-w-0 flex-1 overflow-hidden py-3 motion-reduce:overflow-x-auto" aria-label="Live and upcoming auctions" role="region">
        <div
          className={cn(
            'flex shrink-0 motion-safe:animate-marquee group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]',
            paused && '[animation-play-state:paused]'
          )}
          style={{ '--marquee-duration': marqueeDuration(auctions.length) }}
        >
          {[0, 1].map((copy) => (
            // The second copy only exists to make the loop seamless: hidden from assistive tech and focus.
            <div key={copy} className="flex shrink-0" aria-hidden={copy === 1 || undefined} inert={copy === 1 || undefined}>
              {auctions.map((auction) => (
                <TickerItem key={`${copy}-${auction.id}`} auction={auction} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        aria-pressed={paused}
        aria-label="Pause auction ticker"
        className="grid w-11 shrink-0 place-items-center border-l border-white/[0.06] text-fg-subtle transition-colors hover:text-fg motion-reduce:hidden"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden="true">
          {paused ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" />}
        </svg>
      </button>
    </div>
  );
}

/** Painted gold stroke under a word, drawn in once on load. */
function Brushstroke() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 24"
      preserveAspectRatio="none"
      className="pointer-events-none absolute -bottom-[0.12em] left-[-4%] h-[0.32em] w-[108%] overflow-visible"
    >
      <defs>
        <linearGradient id="hero-brush" x1="0" x2="1">
          <stop offset="0" stopColor="#e9cf8f" stopOpacity="0.95" />
          <stop offset="0.55" stopColor="#c9a24d" />
          <stop offset="1" stopColor="#b87333" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <path
        d="M4 15 C 40 6, 80 19, 118 11 S 190 6, 216 13"
        pathLength="1"
        fill="none"
        stroke="url(#hero-brush)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray="1"
        strokeDashoffset="0"
        className="motion-safe:animate-brush-draw"
      />
    </svg>
  );
}

/**
 * "The Night Gallery": a dark room with a salon hang of real artworks. A warm spotlight
 * follows the pointer (or drifts on its own), frames shift with depth as you move, and a
 * ticker of live lots runs along the floor.
 */
export function HomeHero({ featured, artworks = [], tickerAuctions = [] }) {
  const [roomRef, room] = useElementSize();
  const reducedMotion = usePrefersReducedMotion();
  useGalleryLight(roomRef, reducedMotion);

  const compact = room.width > 0 && room.width < COMPACT_BREAKPOINT;
  const slots = slotsFor(room.width || 1280);
  // a featured auction's artwork comes without its artist; the auction carries it
  const featuredWork = featured?.artwork ? { ...featured.artwork, profile: featured.artwork.profile ?? featured.profile } : null;
  const works = pickHangingWorks(featuredWork, artworks, slots.length);
  const spotRadius = compact ? 230 : 360;

  return (
    <section
      ref={roomRef}
      data-theme="night"
      aria-label="Welcome to ArtBid"
      className="relative isolate overflow-hidden rounded-3xl border border-line"
      style={{
        // Fill the first screen (minus header and page padding) so the ticker sits on the fold.
        height: compact ? 'max(36rem, min(46rem, calc(100dvh - 9.5rem)))' : 'max(38rem, min(50rem, calc(100dvh - 9.5rem)))',
        background: 'radial-gradient(90% 65% at 50% 0%, #25252d 0%, #15151a 52%, #0b0b0d 100%)',
      }}
    >
      {/* picture rail */}
      <div aria-hidden="true" className="absolute inset-x-0 h-px bg-white/[0.07]" style={{ top: `${RAIL_Y}%` }} />
      {/* floor */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[17%] border-t border-white/[0.05] bg-gradient-to-b from-black/30 to-black/80" />
      <div aria-hidden="true" className="absolute bottom-[4%] left-1/2 h-[12%] w-[55%] -translate-x-1/2 rounded-[50%] bg-accent/[0.07] blur-3xl" />

      {/* the hang */}
      {room.width > 0 && (
        <div className={cn('absolute inset-0', compact && 'opacity-55')}>
          {works.map((artwork, index) => (
            <HangingFrame
              key={artwork.id}
              artwork={artwork}
              slot={slots[index]}
              index={index}
              room={room}
              compact={compact}
              auction={index === 0 && featured?.artwork?.id === artwork.id ? featured : null}
            />
          ))}
        </div>
      )}

      {/* the spotlight: darkness everywhere except a warm pool of light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background: `radial-gradient(circle ${spotRadius}px at var(--lx, 50%) var(--ly, 38%), rgb(255 232 190 / 0.10), transparent 62%),
            radial-gradient(circle ${Math.round(spotRadius * 1.5)}px at var(--lx, 50%) var(--ly, 38%), transparent 0%, rgb(8 8 10 / 0.5) 55%, rgb(8 8 10 / 0.84) 100%)`,
        }}
      />

      {/* headline */}
      <div className="pointer-events-none relative z-20 flex h-full flex-col items-center justify-center px-6 pb-16 text-center">
        <p className="eyebrow text-accent motion-safe:animate-fade-up">Live art auctions</p>
        <h1 className="mt-5 max-w-[15ch] text-display-xl [text-shadow:0_2px_30px_rgb(0_0_0/0.6)] motion-safe:animate-fade-up motion-safe:[animation-delay:80ms]">
          Original art,{' '}
          <span className="relative inline-block whitespace-nowrap">
            <em className="gilded pr-1">won</em>
            <Brushstroke />
          </span>{' '}
          in real time.
        </h1>
        <p className="mt-7 max-w-md text-lg text-fg-muted [text-shadow:0_1px_18px_rgb(0_0_0/0.8)] motion-safe:animate-fade-up motion-safe:[animation-delay:160ms]">
          Step into the gallery. Follow the light, find the piece that speaks to you, and bid the moment it does.
        </p>
        <div className="pointer-events-auto mt-9 flex flex-wrap justify-center gap-3 motion-safe:animate-fade-up motion-safe:[animation-delay:240ms]">
          <Button as={Link} to={paths.auctions} size="lg">
            Explore live auctions
          </Button>
          <Button as={Link} to={paths.gallery} size="lg" variant="secondary">
            Enter the gallery
          </Button>
        </div>
        {!compact && (
          <p className="mt-8 text-xs tracking-wide text-fg-subtle motion-safe:animate-fade-up motion-safe:[animation-delay:320ms]">
            Move your cursor to light the room · hover a frame to read its label
          </p>
        )}
      </div>

      <AuctionTicker auctions={tickerAuctions} />
    </section>
  );
}
