import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useAsync } from '@/hooks/useAsync';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { artworksApi } from '@/features/artworks/api';
import { requestDoors } from '@/features/transitions/doors';
import { cn } from '@/lib/cn';
import { Exhibit } from './Exhibit';
import { sideFor } from './card';

const CardContext = createContext(null);

/** Pages call this to show what's being typed on the card: update({ email, name, role, strength }). */
export function useAuthCard() {
  return useContext(CardContext)?.update ?? noop;
}
const noop = () => {};

const CAPTIONS = {
  front: ['Your member card', 'Sign in to step back into the gallery.'],
  back: ['Your card prints as you type', 'Choose to collect or to create, then join.'],
};

/** The 3D card stage (or the 2D exhibit when motion is reduced / WebGL is missing). */
function CardStage({ api }) {
  const { pathname } = useLocation();
  const side = sideFor(pathname);
  const reducedMotion = usePrefersReducedMotion();
  const stageRef = useRef(null);
  const [mode, setMode] = useState(reducedMotion ? 'fallback' : 'loading'); // loading | ready | fallback
  const works = useAsync((signal) => artworksApi.list({ sort: 'newest', limit: 4 }, signal).then((r) => r.items), []);

  useEffect(() => {
    if (reducedMotion) {
      setMode('fallback');
      return undefined;
    }
    if (works.status === 'loading') return undefined;
    let cancelled = false;
    import('./AuthCardScene')
      .then(({ AuthCardScene, webglAvailable }) => {
        if (cancelled || !stageRef.current) return;
        if (!webglAvailable()) {
          setMode('fallback');
          return;
        }
        const scene = new AuthCardScene(stageRef.current, {
          side: sideFor(window.location.pathname),
          artworks: works.data ?? [],
          onReady: () => !cancelled && setMode('ready'),
        });
        api.attach(scene);
      })
      .catch(() => !cancelled && setMode('fallback'));
    return () => {
      cancelled = true;
      api.detach()?.dispose();
    };
    // the scene is built once; the side is pushed below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, works.status]);

  // the card flips when you switch between sign in and sign up
  useEffect(() => api.flipTo(side), [api, side]);

  if (mode === 'fallback') {
    return (
      <>
        <div className="lg:hidden">
          <Exhibit compact />
        </div>
        <div className="hidden h-full lg:block">
          <Exhibit />
        </div>
      </>
    );
  }

  const [title, sub] = CAPTIONS[side];
  return (
    <div
      data-theme="night"
      className="relative isolate h-60 overflow-hidden rounded-3xl border border-line bg-canvas text-fg sm:h-72 lg:h-full lg:min-h-[38rem]"
    >
      <div ref={stageRef} aria-hidden="true" className="absolute inset-0" />
      {mode !== 'ready' && (
        <div className="absolute inset-0 grid place-items-center">
          <p className="eyebrow text-accent motion-safe:animate-pulse">Printing your card…</p>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-canvas via-canvas/80 to-transparent p-8 pt-16 lg:block">
        <p key={side} className="font-display text-3xl italic leading-tight motion-safe:animate-fade-in">
          {title}
        </p>
        <p className="mt-2 text-sm text-fg-muted">{sub}</p>
      </div>
    </div>
  );
}

/**
 * Shared layout for /login and /register: the form (the page) beside a 3D membership card that
 * stays on screen across both pages. After a successful sign in / sign up the card plays its moment,
 * then the gallery doors open onto where you were headed.
 */
export function AuthLayout({ onSuccessTarget }) {
  const sceneRef = useRef(null);
  const pending = useRef({});
  const side = useRef(null);

  const api = useMemo(
    () => ({
      attach(scene) {
        sceneRef.current = scene;
        scene.update(pending.current);
        if (side.current) scene.flipTo(side.current);
      },
      detach() {
        const scene = sceneRef.current;
        sceneRef.current = null;
        return scene;
      },
      update(fields) {
        pending.current = { ...pending.current, ...fields };
        sceneRef.current?.update(fields);
      },
      flipTo(s) {
        side.current = s;
        sceneRef.current?.flipTo(s);
      },
      celebrate(kind) {
        const scene = sceneRef.current;
        if (!scene) return Promise.resolve();
        // never hold anyone back for long, whatever happens to the animation
        return Promise.race([scene.celebrate(kind), new Promise((r) => setTimeout(r, 2500))]);
      },
    }),
    []
  );

  return (
    <CardContext.Provider value={api}>
      <div className="grid items-stretch gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div className="order-last lg:order-first">
          <Outlet />
        </div>
        <aside className={cn('order-first lg:order-last')}>
          <CardStage api={api} />
        </aside>
      </div>
      {onSuccessTarget && <SuccessMoment api={api} target={onSuccessTarget} />}
    </CardContext.Provider>
  );
}

/** Plays the card's success moment once, then walks in through the gallery doors. */
function SuccessMoment({ api, target }) {
  const { pathname } = useLocation();
  const started = useRef(false);
  const run = useCallback(() => {
    if (started.current) return;
    started.current = true;
    api.celebrate(pathname.startsWith('/register') ? 'signup' : 'signin').then(() => requestDoors(target));
  }, [api, pathname, target]);
  useEffect(run, [run]);
  return null;
}
