import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { requestDoors } from '@/features/transitions/doors';
import { cn } from '@/lib/cn';
import { PLATES, plateFor, sideFor } from './card';
import { SceneCanvas } from './SceneCanvas';

/** "← Back": wherever you came from, or the homepage if you landed here directly. */
function BackLink() {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <button
      type="button"
      onClick={() => (location.key !== 'default' ? navigate(-1) : navigate('/'))}
      className="inline-flex items-center gap-1.5 text-sm text-fg-muted transition-colors hover:text-fg"
    >
      <span aria-hidden="true">←</span> Back
    </button>
  );
}

/**
 * Shared layout for /login and /register: art on the left and the form on a quiet panel on the
 * right. Sign in shows a still painting (generative oil marbling, rendered in code, drifting slowly);
 * sign up shows a scene animated in code: a collector studying a painting, or an artist painting
 * one, crossfading as you switch roles. A successful sign in / sign up walks in through the gallery doors.
 */
export function AuthLayout({ onSuccessTarget }) {
  const { pathname } = useLocation();
  const side = sideFor(pathname);
  const [role, setRole] = useState(null); // reported by the register form
  const current = plateFor(side, role);

  // keep each painting mounted once it's been shown, so switching crossfades instead of popping
  const [mounted, setMounted] = useState([current]);
  if (!mounted.includes(current)) setMounted([...mounted, current]);

  // walk in through the doors once signed in
  const started = useRef(false);
  useEffect(() => {
    if (!onSuccessTarget || started.current) return;
    started.current = true;
    requestDoors(onSuccessTarget);
  }, [onSuccessTarget]);

  const plate = PLATES[current];

  return (
    <div className="grid min-h-[calc(100dvh-9rem)] place-items-center py-4 sm:py-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-line shadow-[0_40px_100px_-40px_rgb(0_0_0/0.8)] md:grid-cols-[1.05fr_1fr]">
        {/* the painting */}
        <div
          data-theme="night"
          className="relative isolate h-56 overflow-hidden bg-[#0b0b0d] text-fg sm:h-72 md:h-auto md:min-h-[40rem]"
        >
          {mounted.map((key) =>
            PLATES[key].scene ? (
              <SceneCanvas
                key={key}
                scene={PLATES[key].scene}
                src={PLATES[key].src}
                active={key === current}
                className={cn(
                  'absolute inset-0 -z-10 size-full transition-opacity duration-[1400ms] ease-out',
                  key === current ? 'opacity-100' : 'opacity-0!'
                )}
              />
            ) : (
              <img
                key={key}
                src={PLATES[key].src}
                alt=""
                aria-hidden="true"
                decoding="async"
                fetchPriority={key === current ? 'high' : 'low'}
                className={cn(
                  'absolute inset-0 -z-10 size-full object-cover transition-opacity duration-[1400ms] ease-out',
                  'motion-safe:animate-[auth-drift_32s_ease-in-out_infinite_alternate]',
                  key === current ? 'opacity-100' : 'opacity-0'
                )}
              />
            )
          )}
          {/* a soft shade at the foot so the label stays legible on the bright passages */}
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,transparent_45%,rgb(11_11_13/0.55)_75%,rgb(11_11_13/0.9))]"
          />

          <div className="flex h-full flex-col justify-end p-6 sm:p-8">
            {/* a museum label for the painting */}
            <figure key={current} className="max-w-xs [text-shadow:0_1px_12px_rgb(0_0_0/0.6)] motion-safe:animate-fade-up">
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.22em] text-accent">{plate.number}</p>
              <p className="mt-1.5 font-display text-2xl font-semibold italic leading-tight sm:text-3xl">{plate.title}</p>
              <p className="mt-1 hidden text-xs text-fg-muted sm:block">{plate.medium}</p>
            </figure>
          </div>
        </div>

        {/* the form */}
        <div className="flex flex-col bg-surface px-6 py-7 text-fg sm:px-10 sm:py-9">
          <BackLink />
          <div className="flex flex-1 flex-col justify-center py-6">
            <Outlet context={{ setRole }} />
          </div>
          <p className="text-xs text-fg-subtle">Live auctions for original digital art.</p>
        </div>
      </div>
    </div>
  );
}
