import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { useAdminScene } from './hooks';

const KEY = 'artbid_vault_opened';

/** Once per browser session, never with reduced motion or on a slow device. (Reads only: see below.) */
function shouldPlay() {
  try {
    if (window.sessionStorage.getItem(KEY)) return false;
  } catch {
    return false;
  }
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  if ((navigator.hardwareConcurrency ?? 8) < 4 || navigator.connection?.saveData) return false;
  return true;
}

/**
 * The entrance: a gold vault door fills the screen, spins its wheel, draws its bolts and
 * swings open onto the dashboard (which has been loading behind it). Click or Esc skips it.
 */
export function VaultDoor() {
  const [play] = useState(shouldPlay);
  const [state, setState] = useState(play ? 'closed' : 'gone'); // closed | fading | gone

  // remembered once it has really started (an effect, so a double render in development can't eat it)
  useEffect(() => {
    if (!play) return;
    try {
      window.sessionStorage.setItem(KEY, '1');
    } catch {
      /* storage unavailable: it may play again next time */
    }
  }, [play]);
  const ref = useRef(null);
  const { status } = useAdminScene(
    ref,
    () =>
      Promise.all([import('./three/VaultDoorScene'), import('./three/base')]).then(([m, b]) => ({
        Scene: m.VaultDoorScene,
        webglAvailable: b.webglAvailable,
      })),
    { onFade: () => setState('fading'), onDone: () => setState('gone') },
    { enabled: play }
  );

  useEffect(() => {
    if (state === 'gone') return undefined;
    const skip = (event) => (event.type !== 'keydown' || event.key === 'Escape') && setState('gone');
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [state]);

  // never leave anyone stuck behind the door
  useEffect(() => {
    if (state === 'gone') return undefined;
    const timer = setTimeout(() => setState('gone'), 4500);
    return () => clearTimeout(timer);
  }, [state]);

  if (state === 'gone' || status === 'unsupported' || status === 'error') return null;

  return (
    <div
      aria-hidden="true"
      onClick={() => setState('gone')}
      className={cn(
        'fixed inset-0 z-[80] cursor-pointer bg-canvas transition-opacity duration-500 ease-out',
        state === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'
      )}
    >
      <div ref={ref} className="size-full" />
      <p className="pointer-events-none absolute inset-x-0 bottom-8 text-center text-xs tracking-[0.2em] text-fg-subtle uppercase">
        Click to skip
      </p>
    </div>
  );
}
