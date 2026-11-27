import { useEffect, useRef, useState } from 'react';

const FINE_POINTER = '(pointer: fine)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/**
 * A soft gold "View" / "Bid" bubble that follows the mouse over artworks — the gallery
 * equivalent of a docent pointing at a piece. Any element can opt in with
 * data-cursor="View" (the attribute value is the label). Mouse users only; never on touch
 * screens or with reduced motion. Purely decorative (aria-hidden): the links underneath
 * keep their own accessible names.
 */
export function GalleryCursor() {
  const bubble = useRef(null);
  const [enabled, setEnabled] = useState(false);
  const [label, setLabel] = useState('');

  useEffect(() => {
    const fine = window.matchMedia?.(FINE_POINTER);
    const reduced = window.matchMedia?.(REDUCED_MOTION);
    if (!fine || !reduced) return undefined;
    const update = () => setEnabled(fine.matches && !reduced.matches);
    update();
    fine.addEventListener('change', update);
    reduced.addEventListener('change', update);
    return () => {
      fine.removeEventListener('change', update);
      reduced.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const target = { x: -100, y: -100 };
    const pos = { x: -100, y: -100 };
    let frame = 0;
    let current = '';

    const onMove = (event) => {
      target.x = event.clientX;
      target.y = event.clientY;
      const host = event.target instanceof Element ? event.target.closest('[data-cursor]') : null;
      const next = host?.getAttribute('data-cursor') ?? '';
      if (next !== current) {
        current = next;
        setLabel(next);
      }
    };
    const onLeave = () => {
      current = '';
      setLabel('');
    };

    // Ease towards the pointer for a slightly weighted, physical feel
    const tick = () => {
      pos.x += (target.x - pos.x) * 0.22;
      pos.y += (target.y - pos.y) * 0.22;
      if (bubble.current) bubble.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={bubble}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[90]"
      style={{ transform: 'translate3d(-100px, -100px, 0)' }}
    >
      <div
        className={`grid size-20 place-items-center rounded-full bg-accent/90 text-xs font-semibold uppercase tracking-[0.16em] text-accent-fg shadow-glow backdrop-blur-sm transition-[opacity,transform] duration-300 ease-gallery ${
          label ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
        }`}
      >
        {label}
      </div>
    </div>
  );
}
