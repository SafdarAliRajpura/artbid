import { useRef } from 'react';
import { cn } from '@/lib/cn';
import { useAdminScene, useWants3D } from './hooks';

/** The flat seal: shown with reduced motion or without WebGL. */
function FlatSeal({ className }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="seal-gold" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#f6e2a8" />
          <stop offset="100%" stopColor="#a37b2c" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#seal-gold)" stroke="#85672c" strokeWidth="3" />
      <circle cx="60" cy="60" r="44" fill="none" stroke="rgba(60,40,10,.5)" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="31" fill="none" stroke="rgba(60,40,10,.5)" strokeWidth="1.5" />
      <text
        x="60"
        y="73"
        textAnchor="middle"
        fontFamily="Cormorant Garamond, Georgia, serif"
        fontSize="40"
        fontWeight="600"
        fill="rgba(70,45,10,.8)"
      >
        A
      </text>
    </svg>
  );
}

/** A gold ArtBid seal that turns slowly and tips toward the cursor. */
export function WelcomeSeal({ className }) {
  const wants3D = useWants3D();
  const ref = useRef(null);
  const { status } = useAdminScene(
    ref,
    () =>
      Promise.all([import('./three/SealScene'), import('./three/base')]).then(([m, b]) => ({
        Scene: m.SealScene,
        webglAvailable: b.webglAvailable,
      })),
    { reducedMotion: !wants3D },
    { enabled: wants3D }
  );
  const flat = !wants3D || status === 'unsupported' || status === 'error';
  return (
    <div className={cn('relative', className)} aria-hidden="true">
      {flat ? <FlatSeal className="size-full p-[12%]" /> : <div ref={ref} className="size-full" />}
    </div>
  );
}
