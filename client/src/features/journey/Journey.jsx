import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { artworksApi } from '@/features/artworks/api';
import { Button, Card } from '@/components/ui';
import { paths } from '@/routes/paths';
import { cn } from '@/lib/cn';
import { STATIONS, scrollProgress, stationAt } from './stations';
import { scrollBehavior } from '@/lib/motion';

/** The pinned stage sits this far from the top of the viewport (matches `top-20`). */
const STICKY_TOP = 80;

/** What each station says. Plain, short, and true to the rules further down the page. */
export const STEPS = [
  {
    eyebrow: '01 · Discover',
    title: 'Find the piece that stops you',
    body: 'Walk the gallery or the live auctions. Every lot shows its starting price, the current bid and a live countdown.',
  },
  {
    eyebrow: '02 · Follow',
    title: 'Watch it live',
    body: 'Prices update the instant anyone bids. You see who is bidding, how much, and how long is left. No refreshing.',
  },
  {
    eyebrow: '03 · Bid',
    title: 'Raise your paddle',
    body: 'Bid at least the minimum shown. If someone outbids you, you hear about it right away. A bid in the final minute adds time, so nobody wins by sniping.',
  },
  {
    eyebrow: '04 · Win',
    title: 'The hammer falls. It’s yours.',
    body: 'When the clock reaches zero, the highest bid wins. You and the artist are told straight away, and the piece is marked sold.',
  },
];

/** The section's heading (h1 → h2 → step h3s); hidden, since the page header already says it. */
const SectionTitle = () => (
  <h2 id="journey-title" className="sr-only">
    How an auction works, step by step
  </h2>
);

function StepCards() {
  return (
    <ol className="grid gap-4 sm:grid-cols-2">
      {STEPS.map((step) => (
        <Card as="li" key={step.eyebrow} size="md" flat>
          <p className="eyebrow text-accent">{step.eyebrow}</p>
          <h3 className="mt-3 font-display text-2xl">{step.title}</h3>
          <p className="mt-2 text-sm text-fg-muted">{step.body}</p>
        </Card>
      ))}
    </ol>
  );
}

/**
 * A scroll-driven 3D walk through an auction: a tall section with a pinned WebGL view. The camera
 * glides down a gallery corridor and stops at four stations while the matching card fades in.
 * Reduced motion (or no WebGL) gets the same four steps as plain cards.
 */
export function Journey() {
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const [mode, setMode] = useState('pending'); // pending | loading | ready | static
  const [station, setStation] = useState(-1);
  const progressRef = useRef(0);
  const works = useAsync((signal) => artworksApi.list({ sort: 'newest', limit: 7 }, signal).then((r) => r.items), []);

  // Build the scene once it's near the viewport (three.js is only downloaded then)
  useEffect(() => {
    if (reducedMotion) {
      setMode('static');
      return undefined;
    }
    const section = sectionRef.current;
    if (!section || works.status === 'loading') return undefined;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || sceneRef.current || cancelled) return;
        observer.disconnect();
        setMode('loading');
        import('./JourneyScene')
          .then(({ JourneyScene, webglAvailable }) => {
            if (cancelled || !stageRef.current) return;
            if (!webglAvailable()) {
              setMode('static');
              return;
            }
            sceneRef.current = new JourneyScene(stageRef.current, {
              artworks: works.data ?? [],
              onReady: () => !cancelled && setMode('ready'),
            });
            sceneRef.current.setProgress(progressRef.current);
          })
          .catch(() => !cancelled && setMode('static'));
      },
      { rootMargin: '600px 0px' }
    );
    // Wait until the page itself has loaded and the browser is idle, so the 3D library never
    // competes with the page's own text, images and data.
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 300));
    const cancelIdle = window.cancelIdleCallback ?? clearTimeout;
    let idleId = 0;
    const start = () => {
      idleId = idle(() => !cancelled && observer.observe(section), { timeout: 2500 });
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('load', start);
      cancelIdle(idleId);
      observer.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [reducedMotion, works.status, works.data]);

  // Scroll → progress (for the scene) and the current station (for the cards)
  useEffect(() => {
    if (mode === 'static') return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const stageHeight = stageRef.current?.offsetHeight ?? window.innerHeight;
      const p = scrollProgress(rect.top - STICKY_TOP, rect.height, stageHeight);
      progressRef.current = p;
      sceneRef.current?.setProgress(p);
      setStation(stationAt(p));
      sceneRef.current?.setActive(rect.bottom > 0 && rect.top < window.innerHeight);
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
  }, [mode]);

  /** Jump to a station (the rail dots): scroll so that station's middle is on screen. */
  const goTo = (index) => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;
    const s = STATIONS[index];
    const travel = section.offsetHeight - stage.offsetHeight;
    const sectionTop = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: sectionTop - STICKY_TOP + travel * ((s.start + s.end) / 2), behavior: scrollBehavior() });
  };

  if (mode === 'static') {
    return (
      <section aria-labelledby="journey-title" className="space-y-6">
        <SectionTitle />
        <StepCards />
      </section>
    );
  }

  return (
    <section ref={sectionRef} aria-labelledby="journey-title" className="relative" style={{ height: '520vh' }}>
      <SectionTitle />
      <div
        data-theme="night"
        className="sticky top-20 h-[calc(100dvh-6rem)] overflow-hidden rounded-3xl border border-line bg-canvas text-fg"
      >
        <div ref={stageRef} aria-hidden="true" className="absolute inset-0" />

        {mode !== 'ready' && (
          <div className="absolute inset-0 grid place-items-center">
            <p className="eyebrow text-accent motion-safe:animate-pulse">Opening the gallery…</p>
          </div>
        )}

        {/* intro, before the first station */}
        <div
          className={cn(
            'pointer-events-none absolute inset-x-0 bottom-0 p-6 text-center transition-opacity duration-500 sm:p-10',
            station === -1 ? 'opacity-100' : 'opacity-0'
          )}
        >
          <p className="font-display text-3xl sm:text-4xl">From first look to final bid</p>
          <p className="mt-2 text-sm text-fg-muted">Scroll to walk through an auction ↓</p>
        </div>

        {/* station cards */}
        {STEPS.map((step, i) => (
          <div
            key={step.eyebrow}
            aria-hidden={station !== i}
            className={cn(
              'absolute bottom-4 left-4 right-4 max-w-md rounded-2xl border border-line bg-canvas/80 p-5 shadow-frame backdrop-blur-md transition-[opacity,transform] duration-500 ease-gallery sm:bottom-8 sm:left-8 sm:right-auto sm:p-6',
              station === i ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
            )}
          >
            <p className="eyebrow text-accent">{step.eyebrow}</p>
            <h3 className="mt-2 font-display text-2xl sm:text-3xl">{step.title}</h3>
            <p className="mt-2 text-sm text-fg-muted">{step.body}</p>
            {i === STEPS.length - 1 && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button as={Link} to={paths.auctions} size="sm">
                  See live auctions
                </Button>
                <Button as={Link} to={paths.virtualGallery} size="sm" variant="secondary">
                  Walk the 3D gallery
                </Button>
              </div>
            )}
          </div>
        ))}

        {/* progress rail */}
        <nav aria-label="Journey steps" className="absolute right-4 top-1/2 flex -translate-y-1/2 flex-col gap-3 sm:right-6">
          {STEPS.map((step, i) => (
            <button
              key={step.eyebrow}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Go to step ${i + 1}: ${step.title}`}
              aria-current={station === i ? 'step' : undefined}
              className="group flex items-center justify-end gap-2"
            >
              <span
                className={cn(
                  'hidden text-xs transition-opacity sm:inline',
                  station === i ? 'text-fg opacity-100' : 'text-fg-subtle opacity-0 group-hover:opacity-100'
                )}
              >
                {step.eyebrow.split(' · ')[1]}
              </span>
              <span
                className={cn(
                  'block rounded-full transition-all duration-300',
                  station === i ? 'h-6 w-1.5 bg-accent' : 'size-1.5 bg-white/40 group-hover:bg-white/70'
                )}
              />
            </button>
          ))}
        </nav>
      </div>

      {/* screen readers get the steps as text, not the animation */}
      <div className="sr-only">
        <StepCards />
      </div>
    </section>
  );
}
