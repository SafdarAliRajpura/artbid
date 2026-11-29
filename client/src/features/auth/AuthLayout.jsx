import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { requestDoors } from '@/features/transitions/doors';
import { LogoMark } from '@/components/brand/Logo';
import { paths } from '@/routes/paths';
import { cn } from '@/lib/cn';
import { sideFor } from './card';

const PaintContext = createContext(null);
const noop = () => {};

/** Pages call `useAuthPaint().error()` when something goes wrong: the paint splashes vermilion. */
export function useAuthPaint() {
  return useContext(PaintContext) ?? { error: noop };
}

/** A painted gradient for devices without WebGL (same palette, no motion). */
function PaintedFallback() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(40% 50% at 18% 28%, rgb(201 162 77 / 0.55), transparent 70%),' +
          'radial-gradient(35% 45% at 82% 70%, rgb(180 67 46 / 0.45), transparent 70%),' +
          'radial-gradient(30% 35% at 70% 18%, rgb(243 238 227 / 0.25), transparent 70%),' +
          'radial-gradient(45% 40% at 30% 85%, rgb(140 107 46 / 0.4), transparent 70%), #0b0b0d',
      }}
    />
  );
}

/** The living painting behind the whole page. */
function PaintBackdrop({ api }) {
  const { pathname } = useLocation();
  const reducedMotion = usePrefersReducedMotion();
  const ref = useRef(null);
  const [mode, setMode] = useState('loading'); // loading | ready | fallback

  useEffect(() => {
    let cancelled = false;
    import('./PaintScene')
      .then(({ PaintScene, webglAvailable }) => {
        if (cancelled || !ref.current) return;
        if (!webglAvailable()) {
          setMode('fallback');
          return;
        }
        api.attach(
          new PaintScene(ref.current, {
            side: sideFor(window.location.pathname),
            reducedMotion,
            onReady: () => !cancelled && setMode('ready'),
          })
        );
      })
      .catch(() => !cancelled && setMode('fallback'));
    return () => {
      cancelled = true;
      api.detach()?.dispose();
    };
    // built once; the side is pushed below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  // switching between sign in and sign up swirls the paint into the other palette
  useEffect(() => api.setSide(sideFor(pathname)), [api, pathname]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 bg-canvas">
      {mode === 'fallback' ? (
        <PaintedFallback />
      ) : (
        <div
          ref={ref}
          className={cn('absolute inset-0 transition-opacity duration-1000', mode === 'ready' ? 'opacity-100' : 'opacity-0')}
        />
      )}
    </div>
  );
}

/** Sign in | Create account, as one control at the top of the panel. */
function AuthSwitch() {
  const location = useLocation();
  const side = sideFor(location.pathname);
  const tabs = [
    { side: 'front', to: paths.login, label: 'Sign in' },
    { side: 'back', to: paths.register, label: 'Create account' },
  ];
  return (
    <nav aria-label="Account" className="grid grid-cols-2 gap-1 rounded-full border border-line-strong bg-canvas/60 p-1 text-sm">
      {tabs.map((tab) => (
        <Link
          key={tab.side}
          to={tab.to}
          state={location.state}
          replace
          aria-current={side === tab.side ? 'page' : undefined}
          className={cn(
            'rounded-full px-4 py-2 text-center transition-colors duration-300',
            side === tab.side ? 'bg-accent font-medium text-accent-fg' : 'text-fg-muted hover:text-fg'
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * Shared layout for /login and /register: a living oil painting fills the screen and the form
 * floats on a gilded panel in the middle. The cursor stirs the paint, keystrokes add strokes,
 * mistakes splash vermilion, and a successful sign in / sign up spirals the paint into the logo
 * before the gallery doors open.
 */
export function AuthLayout({ onSuccessTarget }) {
  const sceneRef = useRef(null);
  const side = useRef(null);
  // while the logo forms in the paint, the panel steps aside so it can be seen
  const celebrating = Boolean(onSuccessTarget);

  const api = useMemo(
    () => ({
      attach(scene) {
        sceneRef.current = scene;
        if (side.current) scene.setSide(side.current);
      },
      detach() {
        const scene = sceneRef.current;
        sceneRef.current = null;
        return scene;
      },
      setSide(s) {
        side.current = s;
        sceneRef.current?.setSide(s);
      },
      stroke(kind) {
        sceneRef.current?.stroke(kind);
      },
      error() {
        sceneRef.current?.stroke('error');
      },
      celebrate() {
        const scene = sceneRef.current;
        if (!scene) return Promise.resolve();
        // never hold anyone back for long, whatever happens to the animation
        return Promise.race([scene.celebrate(), new Promise((r) => setTimeout(r, 2500))]);
      },
    }),
    []
  );

  // every keystroke in the form adds a stroke to the painting (passwords in dark ink)
  const onInput = useCallback(
    (event) => {
      const t = event.target;
      if (t?.tagName !== 'INPUT' || t.type === 'radio' || t.type === 'checkbox') return;
      api.stroke(t.getAttribute('autocomplete')?.includes('password') || t.type === 'password' ? 'secret' : 'text');
    },
    [api]
  );

  return (
    <PaintContext.Provider value={api}>
      <PaintBackdrop api={api} />
      <div className="relative z-10 grid min-h-[calc(100dvh-9rem)] place-items-center py-6 sm:py-10">
        <div
          className={cn(
            'w-full max-w-[29rem] transition-[opacity,transform,filter] duration-700 ease-gallery',
            celebrating && 'pointer-events-none translate-y-6 scale-95 opacity-0 blur-sm'
          )}
        >
          <div
            onInput={onInput}
            className="relative rounded-[28px] border border-accent/40 bg-canvas/75 p-6 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.75)] backdrop-blur-xl sm:p-8"
          >
            {/* an inner hairline, like the fillet of a gilded frame */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-[6px] rounded-[22px] border border-accent/15" />
            <div className="relative space-y-6">
              <div className="flex items-center justify-between gap-4">
                <LogoMark className="w-9 text-fg" />
                <div className="w-64 max-w-[75%]">
                  <AuthSwitch />
                </div>
              </div>
              <Outlet />
            </div>
          </div>
          <p className="mt-5 hidden text-center text-xs text-fg-muted pointer-fine:block">
            Move your cursor to stir the paint · every keystroke adds a stroke
          </p>
        </div>
      </div>
      {onSuccessTarget && <SuccessMoment api={api} target={onSuccessTarget} />}
    </PaintContext.Provider>
  );
}

/** Plays the success moment once (paint spirals into the logo), then walks in through the doors. */
function SuccessMoment({ api, target }) {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api.celebrate().then(() => requestDoors(target));
  }, [api, target]);
  return null;
}
