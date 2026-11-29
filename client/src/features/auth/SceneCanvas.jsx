import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { cn } from '@/lib/cn';
import { coverTransform } from './scenes/stage';

const SCENES = {
  viewer: () => import('./scenes/viewer').then((m) => m.createViewer),
  painter: () => import('./scenes/painter').then((m) => m.createPainter),
  room: () => import('./scenes/room').then((m) => m.createRoom),
};

/**
 * An animated scene drawn in code on a <canvas> (see ./scenes). Plays while `active` and on screen,
 * holds a still frame otherwise (and always, for visitors who prefer reduced motion).
 */
export function SceneCanvas({ scene, src, active, className }) {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const startRef = useRef(null);
  const [ready, setReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  // load the painting and the scene's code, then build the scene
  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    Promise.all([SCENES[scene](), img.decode().catch(() => null)]).then(([create]) => {
      if (!alive) return;
      sceneRef.current = create(img.complete && img.naturalWidth ? img : null);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [scene, src]);

  // size the canvas to its box (capped pixel ratio) and draw
  useEffect(() => {
    if (!ready) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf = 0;
    let onScreen = true;
    const playing = () => active && onScreen && !reducedMotion && !document.hidden;

    const draw = (now) => {
      const inst = sceneRef.current;
      startRef.current ??= now;
      const t = reducedMotion ? inst.still : inst.still + (now - startRef.current) / 1000;
      const { s, ox, oy } = coverTransform(canvas.width, canvas.height, inst.focus, inst.zoom(t));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(s, 0, 0, s, ox, oy);
      inst.draw(ctx, t, s);
    };
    const loop = (now) => {
      draw(now);
      raf = playing() ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      kick();
    };
    const sizer = new ResizeObserver(resize);
    sizer.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) kick();
    });
    seen.observe(canvas);
    document.addEventListener('visibilitychange', kick);
    resize();
    return () => {
      cancelAnimationFrame(raf);
      sizer.disconnect();
      seen.disconnect();
      document.removeEventListener('visibilitychange', kick);
    };
  }, [ready, active, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn('transition-opacity duration-700', ready ? 'opacity-100' : 'opacity-0', className)}
    />
  );
}
