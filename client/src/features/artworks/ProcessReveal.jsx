import { useCallback, useEffect, useRef, useState } from 'react';
import { responsiveImage, SIZES } from '@/lib/images';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { cn } from '@/lib/cn';
import { blendAt, revealFrames, wipeMask } from './process';

const STEP_MS = 1500; // how long playing takes per stage
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * "How it came together": the artist's stages stacked over each other, with the later one
 * brushed in over the earlier as you drag across the canvas, scrub the slider or press play.
 * Ends on the finished piece. It plays once by itself the first time it scrolls into view
 * (not when the reader prefers less motion).
 */
export function ProcessReveal({ artwork }) {
  const frames = revealFrames(artwork);
  const last = frames.length - 1;
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(0);
  const [playing, setPlaying] = useState(false);
  const valueRef = useRef(0);
  const frameRef = useRef(null);
  const raf = useRef(0);
  const dragging = useRef(false);

  const set = useCallback((v) => {
    valueRef.current = v;
    setValue(v);
  }, []);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    setPlaying(false);
  }, []);

  /** Glides to `target`; under reduced motion it steps there instead. */
  const glide = useCallback(
    (target, duration) => {
      cancelAnimationFrame(raf.current);
      const from = valueRef.current;
      if (reduced || from === target) {
        set(target);
        setPlaying(false);
        return;
      }
      const ms = duration ?? Math.min(900, 350 + Math.abs(target - from) * 300);
      const start = performance.now();
      setPlaying(true);
      const tick = (now) => {
        const t = Math.min((now - start) / ms, 1);
        set(from + (target - from) * ease(t));
        if (t < 1) raf.current = requestAnimationFrame(tick);
        else setPlaying(false);
      };
      raf.current = requestAnimationFrame(tick);
    },
    [reduced, set]
  );

  const play = useCallback(() => {
    if (valueRef.current >= last - 0.01) set(0);
    glide(last, (last - valueRef.current) * STEP_MS);
  }, [glide, last, set]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // Play through once, the first time most of the canvas is on screen (the whole section can be
  // taller than a phone's screen)
  useEffect(() => {
    const node = frameRef.current;
    if (!node || reduced || last < 1 || typeof IntersectionObserver === 'undefined') return undefined;
    let timer;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        timer = setTimeout(() => {
          if (valueRef.current === 0 && !dragging.current) play();
        }, 500);
      },
      { threshold: 0.6 }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [reduced, last, play]);

  if (last < 1) return null;

  const { base, next, t, nearest } = blendAt(value, frames.length);
  const current = frames[nearest];
  const cover = frames[last];
  const ratio = cover.width && cover.height ? cover.width / cover.height : 4 / 5;

  const scrubTo = (event) => {
    const box = frameRef.current.getBoundingClientRect();
    set(Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1) * last);
  };

  return (
    <section aria-labelledby="process-title" className="space-y-6 border-t border-line pt-10">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="eyebrow text-accent">Process</p>
          <h2 id="process-title" className="mt-2 text-display-sm">
            How it came together
          </h2>
        </div>
        <p className="text-sm text-fg-muted">Drag across the canvas, or press play.</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
        <div className="space-y-4">
          <div
            ref={frameRef}
            role="img"
            aria-label={`${artwork.title}: ${current.name}, stage ${nearest + 1} of ${frames.length}`}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              stop();
              dragging.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              scrubTo(event);
            }}
            onPointerMove={(event) => dragging.current && scrubTo(event)}
            onPointerUp={() => {
              dragging.current = false;
            }}
            onPointerCancel={() => {
              dragging.current = false;
            }}
            className="relative mx-auto cursor-ew-resize touch-pan-y select-none overflow-hidden rounded-frame bg-surface-sunken shadow-frame"
            style={{ aspectRatio: `${ratio}`, width: `min(100%, calc(72vh * ${ratio.toFixed(4)}))` }}
          >
            {frames.map((frame, index) => {
              const shown = index === base || index === next;
              return (
                <img
                  key={frame.key}
                  {...responsiveImage(frame, { sizes: SIZES.detail })}
                  alt=""
                  draggable={false}
                  loading="lazy"
                  className={cn('pointer-events-none absolute inset-0 size-full object-contain', !shown && 'invisible')}
                  style={index === next ? { maskImage: wipeMask(t), WebkitMaskImage: wipeMask(t) } : undefined}
                />
              );
            })}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1.5 text-xs text-white backdrop-blur-md"
            >
              {current.name}
              <span className="text-white/60"> · {nearest + 1} of {frames.length}</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (playing ? stop() : play())}
              aria-label={playing ? 'Pause' : 'Play the process'}
              className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-fg transition-colors hover:border-accent hover:text-accent"
            >
              {playing ? (
                <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden="true">
                  <rect x="5" y="4" width="3.5" height="12" rx="1" />
                  <rect x="11.5" y="4" width="3.5" height="12" rx="1" />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" className="ml-0.5 size-4" fill="currentColor" aria-hidden="true">
                  <path d="M6 4.5v11a.8.8 0 0 0 1.2.7l9-5.5a.8.8 0 0 0 0-1.4l-9-5.5A.8.8 0 0 0 6 4.5Z" />
                </svg>
              )}
            </button>
            <input
              type="range"
              min="0"
              max={last * 100}
              step="1"
              value={Math.round(value * 100)}
              onChange={(event) => {
                stop();
                set(Number(event.target.value) / 100);
              }}
              onKeyDown={(event) => {
                // arrows step a whole stage (the fine steps are for dragging)
                const forward = event.key === 'ArrowRight' || event.key === 'ArrowUp';
                const back = event.key === 'ArrowLeft' || event.key === 'ArrowDown';
                if (!forward && !back) return;
                event.preventDefault();
                const v = valueRef.current;
                glide(forward ? Math.min(Math.floor(v + 0.001) + 1, last) : Math.max(Math.ceil(v - 0.001) - 1, 0));
              }}
              aria-label="Stage of the process"
              aria-valuetext={`${current.name}, stage ${nearest + 1} of ${frames.length}`}
              className="h-10 flex-1 cursor-pointer accent-[var(--accent)]"
            />
          </div>
        </div>

        <ol className="space-y-2 self-start">
          {frames.map((frame, index) => (
            <li key={frame.key}>
              <button
                type="button"
                onClick={() => glide(index)}
                aria-current={index === nearest ? 'step' : undefined}
                className={cn(
                  'flex w-full items-start gap-4 rounded-xl border p-3 text-left transition-colors',
                  index === nearest ? 'border-accent/50 bg-accent-soft' : 'border-line hover:bg-hover'
                )}
              >
                <img
                  {...responsiveImage(frame, { width: 72 })}
                  alt=""
                  loading="lazy"
                  className="size-16 shrink-0 rounded-md bg-surface-sunken object-cover"
                />
                <span className="min-w-0">
                  <span className="block text-xs tabular-nums text-fg-subtle">{String(index + 1).padStart(2, '0')}</span>
                  <span className={cn('block font-medium', index === nearest ? 'text-accent' : 'text-fg')}>{frame.name}</span>
                  {frame.note && <span className="mt-1 block text-sm leading-relaxed text-fg-muted wrap-anywhere">{frame.note}</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
