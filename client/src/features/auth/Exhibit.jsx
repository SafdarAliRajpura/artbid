import { useEffect, useState } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { artworksApi } from '@/features/artworks/api';
import { responsiveImage } from '@/lib/images';
import { cn } from '@/lib/cn';

/* The 2D fallback for the sign-in pages (reduced motion, or no WebGL): real artworks rotating
   through a floating gold frame. */
const ROTATE_MS = 5500;
const GOLD = 'linear-gradient(135deg, #e9cf8f, #c9a24d 35%, #85672c 68%, #c9a24d)';

/** Real artworks rotating through a floating, spot-lit gold frame. */
export function Exhibit({ compact = false }) {
  const reducedMotion = usePrefersReducedMotion();
  const works = useAsync(
    (signal) =>
      artworksApi
        .list({ sort: 'newest', limit: 6 }, signal)
        .then((res) => res.items.filter((w) => w.coverImage ?? w.images?.[0])),
    []
  );
  const items = works.data ?? [];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2 || reducedMotion) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % items.length), ROTATE_MS);
    return () => clearInterval(timer);
  }, [items.length, reducedMotion]);

  const current = items[index];

  return (
    <div
      data-theme="night"
      aria-hidden="true"
      className={cn(
        'relative isolate overflow-hidden rounded-3xl border border-line bg-canvas text-fg',
        compact ? 'h-56' : 'h-full min-h-[38rem]'
      )}
    >
      {/* the room: a pool of light on a dark wall, tinted by the current piece */}
      {current && (
        <img
          key={`bg-${current.id}`}
          {...responsiveImage(current.coverImage ?? current.images?.[0], { width: 96 })}
          alt=""
          className="absolute inset-0 -z-20 size-full scale-125 object-cover opacity-25 blur-3xl saturate-150 motion-safe:animate-fade-in"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(55%_45%_at_50%_32%,rgb(255_236_200/0.14),transparent_70%),linear-gradient(to_bottom,transparent_60%,rgb(0_0_0/0.6))]" />

      <div className={cn('flex h-full flex-col items-center justify-center', compact ? 'px-6' : 'px-10 pb-36 pt-12')}>
        <div className="[perspective:1400px]">
          {items.map((work, i) => {
            const cover = work.coverImage ?? work.images?.[0];
            const aspect = cover?.width && cover?.height ? cover.width / cover.height : 0.8;
            const active = i === index;
            return (
              <div
                key={work.id}
                className={cn(
                  'transition-opacity duration-1000 ease-out',
                  active ? 'relative opacity-100' : 'pointer-events-none absolute inset-0 opacity-0'
                )}
              >
                <div
                  className={cn('rounded-[2px] shadow-frame', active && !reducedMotion && 'motion-safe:animate-float-tilt')}
                  style={{
                    padding: compact ? 6 : 12,
                    background: GOLD,
                    width: compact ? `min(9rem, calc(8rem * ${aspect}))` : `min(22rem, calc(24rem * ${aspect}))`,
                  }}
                >
                  <div className="bg-paper-100" style={{ padding: compact ? 6 : 14 }}>
                    <img
                      {...responsiveImage(cover, { width: compact ? 140 : 360 })}
                      alt=""
                      className="block w-full object-cover"
                      style={{ aspectRatio: aspect }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
          {!items.length && (
            <div className="rounded-[2px] p-3 shadow-frame" style={{ background: GOLD, width: compact ? '8rem' : '18rem' }}>
              <div className="aspect-[4/5] bg-surface-sunken" />
            </div>
          )}
        </div>
        {/* floor shadow */}
        {!compact && <div className="mt-10 h-5 w-56 rounded-[50%] bg-black/60 blur-xl" />}
      </div>

      {!compact && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-canvas via-canvas/85 to-transparent p-10 pt-20">
          <p className="font-display text-4xl italic leading-tight">Every piece here is one of one.</p>
          <div className="mt-4 flex items-end justify-between gap-6">
            <p className="min-w-0 text-sm text-fg-muted">
              {current ? (
                <>
                  <span className="eyebrow mr-2 text-accent">Now showing</span>
                  <span className="text-fg">{current.title}</span> · {current.profile?.displayName}
                </>
              ) : (
                <span className="eyebrow text-fg-subtle">ArtBid · Live digital art auctions</span>
              )}
            </p>
            {items.length > 1 && (
              <div className="flex shrink-0 gap-1.5">
                {items.map((work, i) => (
                  <span
                    key={work.id}
                    className={cn(
                      'h-1 rounded-full transition-all duration-500',
                      i === index ? 'w-6 bg-accent' : 'w-1.5 bg-white/25'
                    )}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
