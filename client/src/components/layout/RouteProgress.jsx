import { useEffect, useState } from 'react';
import { useNavigation } from 'react-router';
import { cn } from '@/lib/cn';

/**
 * A thin gold bar along the top of the window while the next page loads. It waits a moment
 * before showing (quick navigations never flash it), creeps forward, then completes and fades.
 */
export function RouteProgress() {
  const busy = useNavigation().state !== 'idle';
  const [phase, setPhase] = useState('idle'); // idle → loading → done → idle

  useEffect(() => {
    if (busy) {
      const timer = setTimeout(() => setPhase('loading'), 120);
      return () => clearTimeout(timer);
    }
    setPhase((current) => (current === 'loading' ? 'done' : 'idle'));
    return undefined;
  }, [busy]);

  useEffect(() => {
    if (phase !== 'done') return undefined;
    const timer = setTimeout(() => setPhase('idle'), 500);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === 'idle') return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-0.5">
      <div
        className={cn(
          'h-full origin-left bg-[linear-gradient(90deg,#b87333,#e9cf8f_60%,#c9a24d)] shadow-[0_0_10px_rgb(201_162_77/0.7)]',
          phase === 'loading'
            ? 'animate-[route-progress_8s_cubic-bezier(0.1,0.7,0.2,1)_forwards]'
            : 'scale-x-100 opacity-0 transition-opacity delay-150 duration-300'
        )}
      />
    </div>
  );
}
