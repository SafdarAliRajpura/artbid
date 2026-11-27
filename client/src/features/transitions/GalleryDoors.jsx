import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { onDoorsRequest } from './doors';

const CLOSE_MS = 460;
const OPEN_MS = 1150;

function Door({ side }) {
  const left = side === 'left';
  return (
    <div
      className={`door door-${side} absolute inset-y-0 w-1/2 overflow-hidden`}
      style={{
        [side]: 0,
        transformOrigin: left ? 'left center' : 'right center',
        background: 'linear-gradient(180deg, #1d1b20, #121115)',
        boxShadow: left ? 'inset -1px 0 0 rgb(201 162 77 / 0.5)' : 'inset 1px 0 0 rgb(201 162 77 / 0.5)',
      }}
    >
      {/* two raised panels with gold beading */}
      {['top-[6%] h-[40%]', 'bottom-[6%] h-[44%]'].map((pos) => (
        <div
          key={pos}
          className={`absolute ${pos} inset-x-[14%] rounded-[3px] border border-[#c9a24d]/30`}
          style={{
            background: 'linear-gradient(135deg, rgb(255 255 255 / 0.03), transparent 60%)',
            boxShadow: 'inset 0 0 0 6px rgb(0 0 0 / 0.25)',
          }}
        />
      ))}
      {/* the handle, on the meeting edge */}
      <div
        className="absolute top-1/2 h-24 w-1.5 -translate-y-1/2 rounded-full"
        style={{
          [left ? 'right' : 'left']: '1.25rem',
          background: 'linear-gradient(90deg, #85672c, #e9cf8f, #85672c)',
        }}
      />
    </div>
  );
}

/**
 * "Gallery doors": a 3D double-door transition for the big entrances (the 3D gallery, an
 * auction room). The doors shut, the route changes behind them, then they swing open.
 * Skipped entirely for reduced motion.
 */
export function GalleryDoors() {
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();
  const [phase, setPhase] = useState('idle');
  const timers = useRef([]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    const off = onDoorsRequest((to) => {
      if (reducedMotion) {
        navigate(to);
        return;
      }
      clear();
      setPhase('closing');
      timers.current.push(
        setTimeout(() => {
          navigate(to);
          window.scrollTo(0, 0);
          setPhase('opening');
          timers.current.push(setTimeout(() => setPhase('idle'), OPEN_MS));
        }, CLOSE_MS)
      );
    });
    return () => {
      off();
      clear();
    };
  }, [navigate, reducedMotion]);

  if (phase === 'idle') return null;
  return (
    <div
      aria-hidden="true"
      data-phase={phase}
      className="doors pointer-events-auto fixed inset-0 z-[100]"
      style={{ perspective: '1800px' }}
    >
      <Door side="left" />
      <Door side="right" />
    </div>
  );
}
