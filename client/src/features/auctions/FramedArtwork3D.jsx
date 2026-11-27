import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { aspectRatioOf } from '@/lib/media';
import { responsiveImage, SIZES } from '@/lib/images';
import { HERO_TRANSITION } from '@/lib/viewTransition';

const DEPTH = 26; // frame depth in px
const MAX_YAW = 38;
const MAX_PITCH = 18;
const HOVER_TILT = 6;
const GOLD = 'linear-gradient(135deg, #e9cf8f, #c9a24d 35%, #85672c 68%, #c9a24d)';
const EDGE_V = 'linear-gradient(to bottom, #85672c, #5e4920 50%, #85672c)';
const EDGE_H = 'linear-gradient(to right, #85672c, #5e4920 50%, #85672c)';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * The lot as a physical object: a gold frame with real depth that turns when you drag it
 * (springing back on release) and leans slightly toward the cursor, with light sweeping
 * across the glass. CSS 3D only — no WebGL needed. Static under reduced motion.
 */
export function FramedArtwork3D({ image, alt }) {
  const reducedMotion = usePrefersReducedMotion();
  const [rot, setRot] = useState({ yaw: 0, pitch: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null);
  const box = useRef(null);
  const aspect = image?.width && image?.height ? image.width / image.height : 0.8;

  useEffect(() => setRot({ yaw: 0, pitch: 0 }), [image?.url]);

  if (!image) return null;

  const onPointerDown = (event) => {
    if (reducedMotion) return;
    drag.current = { x: event.clientX, y: event.clientY, start: rot };
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId); // keep the drag if the pointer leaves the frame
    } catch {
      /* capture is a nicety; dragging works without it */
    }
  };

  const onPointerMove = (event) => {
    if (reducedMotion) return;
    if (drag.current) {
      const { x, y, start } = drag.current;
      setRot({
        yaw: clamp(start.yaw + (event.clientX - x) * 0.35, -MAX_YAW, MAX_YAW),
        pitch: clamp(start.pitch - (event.clientY - y) * 0.25, -MAX_PITCH, MAX_PITCH),
      });
    } else if (event.pointerType === 'mouse') {
      // Gentle lean toward the cursor while hovering
      const r = box.current.getBoundingClientRect();
      const nx = (event.clientX - r.left) / r.width - 0.5;
      const ny = (event.clientY - r.top) / r.height - 0.5;
      setRot({ yaw: nx * HOVER_TILT * 2, pitch: -ny * HOVER_TILT * 2 });
    }
  };

  const release = () => {
    drag.current = null;
    setDragging(false);
    setRot({ yaw: 0, pitch: 0 }); // spring back
  };

  // Light sweeps across the glass as the frame turns
  const sheenX = 50 - rot.yaw * 1.6;
  const sheenY = 30 + rot.pitch * 1.4;

  return (
    <div
      className="relative mx-auto select-none py-6 [perspective:1600px]"
      style={{ width: `min(100%, calc(72vh * ${aspect}))` }}
    >
      <div
        ref={box}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={() => !drag.current && setRot({ yaw: 0, pitch: 0 })}
        aria-roledescription="3D framed artwork"
        className={`relative w-full touch-pan-y ${reducedMotion ? '' : dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          aspectRatio: aspectRatioOf(image),
          transformStyle: 'preserve-3d',
          transform: `rotateX(${rot.pitch}deg) rotateY(${rot.yaw}deg)`,
          transition: dragging ? 'none' : 'transform 700ms cubic-bezier(0.22, 1.4, 0.36, 1)', // springy settle
        }}
      >
        {/* frame edges with real depth */}
        <span aria-hidden="true" className="absolute left-0 top-0 h-full origin-left" style={{ width: DEPTH, background: EDGE_V, transform: 'rotateY(90deg)' }} />
        <span aria-hidden="true" className="absolute right-0 top-0 h-full origin-right" style={{ width: DEPTH, background: EDGE_V, transform: 'rotateY(-90deg)' }} />
        <span aria-hidden="true" className="absolute left-0 top-0 w-full origin-top" style={{ height: DEPTH, background: EDGE_H, transform: 'rotateX(-90deg)' }} />
        <span aria-hidden="true" className="absolute bottom-0 left-0 w-full origin-bottom" style={{ height: DEPTH, background: EDGE_H, transform: 'rotateX(90deg)' }} />
        <span aria-hidden="true" className="absolute inset-0 bg-ink-950" style={{ transform: `translateZ(-${DEPTH}px)` }} />

        {/* front: gold moulding, cream mat, artwork, glass */}
        <div className="absolute inset-0 p-[3%]" style={{ background: GOLD, boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.35)' }}>
          <div className="size-full bg-paper-100 p-[4.5%] shadow-[inset_0_2px_6px_rgb(0_0_0/0.35)]">
            <img
              {...responsiveImage(image, { sizes: SIZES.detail })}
              alt={alt}
              draggable={false}
              className="size-full object-cover"
              style={{ viewTransitionName: HERO_TRANSITION }}
            />
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 mix-blend-screen"
            style={{ background: `radial-gradient(60% 45% at ${sheenX}% ${sheenY}%, rgb(255 248 230 / 0.22), transparent 70%)` }}
          />
        </div>
      </div>

      {/* floor shadow that slides opposite to the turn */}
      <div
        aria-hidden="true"
        className="mx-auto mt-6 h-5 w-4/5 rounded-[50%] bg-black/60 blur-xl transition-transform duration-500"
        style={{ transform: `translateX(${-rot.yaw * 1.2}px) scaleX(${1 - Math.abs(rot.yaw) / 160})` }}
      />
      {!reducedMotion && <p className="mt-2 text-center text-xs text-fg-subtle">Drag to turn the frame</p>}
    </div>
  );
}
