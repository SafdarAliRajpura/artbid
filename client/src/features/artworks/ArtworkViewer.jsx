import { useEffect, useRef, useState } from 'react';
import { useElementSize } from '@/hooks/useElementSize';
import { imageUrl } from '@/lib/images';
import { cn } from '@/lib/cn';
import {
  MAX_SCALE,
  MIN_SCALE,
  PRINT_SIZES_CM,
  SOFA_WIDTH_CM,
  clampPan,
  fitSize,
  isDarkColor,
  neededWidth,
  roomLayout,
  zoomAt,
} from './viewerMath';

const WALLS = [
  { id: 'warm', label: 'Warm white', color: '#e8e2d6' },
  { id: 'grey', label: 'Gallery grey', color: '#8f8d88' },
  { id: 'green', label: 'Deep green', color: '#2e463f' },
  { id: 'clay', label: 'Terracotta', color: '#8a4a36' },
];

const aspectOf = (image) => (image?.width && image?.height ? image.width / image.height : 0.8);

function IconButton({ label, onClick, disabled, active, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        'grid size-10 place-items-center rounded-full border text-sm transition-colors disabled:opacity-30',
        active ? 'border-accent bg-accent-soft text-accent' : 'border-white/15 bg-black/40 text-white hover:border-accent/60 hover:text-accent'
      )}
    >
      {children}
    </button>
  );
}

/** Zoom & pan stage: wheel, pinch, double-click, drag, keyboard. */
function ZoomStage({ image, title }) {
  const [stageRef, view] = useElementSize();
  const [state, setState] = useState({ x: 0, y: 0, scale: 1 });
  const [hiResLoaded, setHiResLoaded] = useState(false);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const aspect = aspectOf(image);
  const fitted = fitSize(view.width, view.height, aspect);
  const stateRef = useRef(state);
  stateRef.current = state;

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const baseSrc = imageUrl(image, neededWidth(fitted.width || 800, 1, dpr));
  const hiSrc = imageUrl(image, neededWidth(fitted.width || 800, Math.max(state.scale, 1.5), dpr));
  const wantHiRes = state.scale > 1.3 && hiSrc !== baseSrc;

  useEffect(() => setHiResLoaded(false), [hiSrc]);

  // Point relative to the stage centre
  const local = (clientX, clientY) => {
    const rect = stageRef.current.getBoundingClientRect();
    return { px: clientX - rect.left - rect.width / 2, py: clientY - rect.top - rect.height / 2 };
  };

  // Wheel zoom needs a non-passive listener to stop the page from scrolling
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      const { px, py } = local(event.clientX, event.clientY);
      const factor = Math.exp(-event.deltaY * 0.0015);
      setState((s) => zoomAt(s, factor, px, py, fitted, view));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitted.width, fitted.height, view.width, view.height]);

  const onPointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    gesture.current = null;
  };

  const onPointerMove = (event) => {
    if (!pointers.current.has(event.pointerId)) return;
    const prev = pointers.current.get(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.current.values()];

    if (points.length === 2) {
      // Pinch: zoom by the change in finger distance, around the midpoint
      const dist = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const mid = local((points[0].x + points[1].x) / 2, (points[0].y + points[1].y) / 2);
      if (gesture.current?.dist) {
        const factor = dist / gesture.current.dist;
        setState((s) => zoomAt(s, factor, mid.px, mid.py, fitted, view));
      }
      gesture.current = { dist };
    } else if (points.length === 1 && stateRef.current.scale > 1) {
      setState((s) => clampPan({ x: s.x + event.clientX - prev.x, y: s.y + event.clientY - prev.y, scale: s.scale }, fitted, view));
    }
  };

  const onPointerUp = (event) => {
    pointers.current.delete(event.pointerId);
    gesture.current = null;
  };

  const onDoubleClick = (event) => {
    const { px, py } = local(event.clientX, event.clientY);
    setState((s) => (s.scale > 1.05 ? { x: 0, y: 0, scale: 1 } : zoomAt(s, 2.5, px, py, fitted, view)));
  };

  const zoomBy = (factor) => setState((s) => zoomAt(s, factor, 0, 0, fitted, view));

  const onKeyDown = (event) => {
    const pan = 80;
    const actions = {
      '+': () => zoomBy(1.4),
      '=': () => zoomBy(1.4),
      '-': () => zoomBy(1 / 1.4),
      0: () => setState({ x: 0, y: 0, scale: 1 }),
      ArrowLeft: () => setState((s) => clampPan({ ...s, x: s.x + pan }, fitted, view)),
      ArrowRight: () => setState((s) => clampPan({ ...s, x: s.x - pan }, fitted, view)),
      ArrowUp: () => setState((s) => clampPan({ ...s, y: s.y + pan }, fitted, view)),
      ArrowDown: () => setState((s) => clampPan({ ...s, y: s.y - pan }, fitted, view)),
    };
    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  };

  const transform = `translate3d(${state.x}px, ${state.y}px, 0) scale(${state.scale})`;
  const dragging = pointers.current.size > 0;

  return (
    <div className="relative size-full">
      <div
        ref={stageRef}
        role="img"
        aria-label={`${title}. Zoom ${Math.round(state.scale * 100)}%. Use plus and minus to zoom and arrow keys to pan.`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
        className={cn(
          'relative size-full touch-none select-none overflow-hidden focus-visible:outline-offset-[-4px]',
          state.scale > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        )}
      >
        {fitted.width > 0 && (
          <div
            className="absolute left-1/2 top-1/2"
            style={{
              width: fitted.width,
              height: fitted.height,
              marginLeft: -fitted.width / 2,
              marginTop: -fitted.height / 2,
              transform,
              transition: dragging ? 'none' : 'transform 220ms var(--ease-gallery)',
            }}
          >
            <img src={baseSrc} alt="" draggable={false} className="absolute inset-0 size-full object-contain shadow-frame" />
            {wantHiRes && (
              <img
                src={hiSrc}
                alt=""
                draggable={false}
                onLoad={() => setHiResLoaded(true)}
                className={cn('absolute inset-0 size-full object-contain transition-opacity duration-300', hiResLoaded ? 'opacity-100' : 'opacity-0')}
              />
            )}
          </div>
        )}
      </div>

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/50 p-1.5 backdrop-blur-md">
        <IconButton label="Zoom out" onClick={() => zoomBy(1 / 1.4)} disabled={state.scale <= MIN_SCALE}>
          −
        </IconButton>
        <span className="w-14 text-center text-xs tabular-nums text-white/80">{Math.round(state.scale * 100)}%</span>
        <IconButton label="Zoom in" onClick={() => zoomBy(1.4)} disabled={state.scale >= MAX_SCALE}>
          +
        </IconButton>
        <IconButton label="Reset zoom" onClick={() => setState({ x: 0, y: 0, scale: 1 })} disabled={state.scale === 1}>
          ⟲
        </IconButton>
      </div>
    </div>
  );
}

function Sofa() {
  return (
    <svg viewBox="0 0 420 150" className="block w-full" aria-hidden="true">
      <defs>
        <linearGradient id="sofa-fabric" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4642" />
          <stop offset="1" stopColor="#2f2c29" />
        </linearGradient>
      </defs>
      <rect x="8" y="22" width="404" height="70" rx="22" fill="url(#sofa-fabric)" />
      <rect x="0" y="58" width="46" height="70" rx="16" fill="#3a3734" />
      <rect x="374" y="58" width="46" height="70" rx="16" fill="#3a3734" />
      <rect x="40" y="78" width="340" height="44" rx="12" fill="#3f3b38" />
      <line x1="210" y1="80" x2="210" y2="120" stroke="#2a2725" strokeWidth="2" />
      <rect x="40" y="122" width="12" height="22" rx="3" fill="#1e1c1a" />
      <rect x="368" y="122" width="12" height="22" rx="3" fill="#1e1c1a" />
    </svg>
  );
}

/** The artwork hung above a sofa, at a chosen print size, on a chosen wall colour. */
function RoomStage({ image, title }) {
  const [roomRef, room] = useElementSize();
  const [printCm, setPrintCm] = useState(PRINT_SIZES_CM[1]);
  const [wall, setWall] = useState(WALLS[0]);
  const aspect = aspectOf(image);

  // tall works at big sizes step the whole scene back so the top of the frame stays on the wall
  const { sofaWidth, sofaTop, artWidth, artHeight, artBottom, frame, mat } = roomLayout({
    width: room.width,
    height: room.height,
    aspect,
    printCm,
  });
  const dark = isDarkColor(wall.color);
  const custom = wall.id === 'custom';

  return (
    <div className="flex size-full flex-col">
      <div ref={roomRef} className="relative min-h-0 flex-1 overflow-hidden" style={{ backgroundColor: wall.color }}>
        {/* soft light falling on the wall */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'radial-gradient(60% 55% at 50% 18%, rgb(255 255 255 / 0.22), transparent 70%), linear-gradient(to bottom, transparent 60%, rgb(0 0 0 / 0.18))' }}
        />
        {/* floor */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[24%]"
          style={{ background: 'linear-gradient(to bottom, #6b5440, #4a3a2c)', boxShadow: 'inset 0 6px 10px -6px rgb(0 0 0 / 0.5)' }}
        />
        {room.width > 0 && (
          <>
            <img
              src={imageUrl(image, Math.min(1600, Math.ceil(artWidth * 2)))}
              alt={`${title}, shown as a ${printCm} cm wide print above a sofa`}
              className="absolute left-1/2 -translate-x-1/2 bg-white object-cover transition-all duration-500 ease-gallery"
              style={{
                width: artWidth + 2 * (frame + mat),
                height: artHeight + 2 * (frame + mat),
                top: artBottom - artHeight - 2 * (frame + mat),
                padding: mat,
                border: `${frame}px solid #161412`,
                boxShadow: '0 18px 30px -12px rgb(0 0 0 / 0.55), 0 2px 4px rgb(0 0 0 / 0.25)',
              }}
            />
            <div
              className="absolute left-1/2 -translate-x-1/2 transition-all duration-500 ease-gallery"
              style={{ width: sofaWidth, top: sofaTop }}
            >
              <Sofa />
            </div>
          </>
        )}
        <p className={cn('absolute left-4 top-4 rounded-full px-3 py-1 text-xs', dark ? 'bg-black/30 text-white/85' : 'bg-white/60 text-black/70')}>
          {printCm} cm wide print · sofa {SOFA_WIDTH_CM} cm
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-2" role="group" aria-label="Print size">
          <span className="eyebrow text-fg-subtle">Size</span>
          {PRINT_SIZES_CM.map((cm) => (
            <button
              key={cm}
              type="button"
              aria-pressed={cm === printCm}
              onClick={() => setPrintCm(cm)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-sm tabular-nums transition-colors',
                cm === printCm ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong text-fg-muted hover:text-fg'
              )}
            >
              {cm} cm
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2" role="group" aria-label="Wall colour">
          <span className="eyebrow text-fg-subtle">Wall</span>
          {WALLS.map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={w.id === wall.id}
              aria-label={w.label}
              title={w.label}
              onClick={() => setWall(w)}
              className={cn('size-8 rounded-full ring-offset-2 ring-offset-surface transition', w.id === wall.id ? 'ring-2 ring-accent' : 'ring-1 ring-line-strong')}
              style={{ backgroundColor: w.color }}
            />
          ))}
          {/* any shade: a rainbow swatch that opens the colour picker, then shows the chosen colour */}
          <label
            title="Pick your own colour"
            className={cn(
              'relative grid size-8 cursor-pointer place-items-center rounded-full ring-offset-2 ring-offset-surface transition focus-within:ring-2 focus-within:ring-accent',
              custom ? 'ring-2 ring-accent' : 'ring-1 ring-line-strong'
            )}
            style={{
              background: custom
                ? wall.color
                : 'conic-gradient(from 90deg, #e8e2d6, #c9a24d, #8a4a36, #b3262f, #5b3a6e, #2b4f7a, #2e463f, #8f8d88, #e8e2d6)',
            }}
          >
            <input
              type="color"
              aria-label="Custom wall colour"
              value={custom ? wall.color : WALLS[0].color}
              onChange={(e) => setWall({ id: 'custom', label: 'Custom colour', color: e.target.value })}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={cn('pointer-events-none size-4', custom && isDarkColor(wall.color) ? 'text-white/85' : 'text-black/70')}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              {custom ? (
                <path d="M14.5 4.5l5 5M17 2l5 5-9.5 9.5-5-5zM7.5 11.5L4 15v5h5l3.5-3.5" />
              ) : (
                <path d="M12 5v14M5 12h14" />
              )}
            </svg>
          </label>
        </div>
      </div>
    </div>
  );
}

/**
 * Full-screen artwork viewer: deep zoom for inspecting detail, and "view in a room" to judge
 * scale. `mode` picks the starting view.
 */
export function ArtworkViewer({ open, onClose, image, title, initialMode = 'zoom' }) {
  const ref = useRef(null);
  const [mode, setMode] = useState(initialMode);

  useEffect(() => {
    if (open) setMode(initialMode);
  }, [open, initialMode]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return undefined;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={`${title} — viewer`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-canvas p-0 text-fg backdrop:bg-black/90 open:motion-safe:animate-fade-in"
    >
      {open && image && (
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:gap-4 sm:px-6">
            <p className="min-w-0 truncate font-display text-xl">{title}</p>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <div role="group" aria-label="View" className="flex rounded-full border border-line bg-surface-sunken p-1">
                {[
                  ['zoom', 'Zoom', 'Zoom'],
                  ['room', 'View in a room', 'In a room'],
                ].map(([id, label, short]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={mode === id}
                    onClick={() => setMode(id)}
                    className={cn(
                      'whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors sm:px-3.5',
                      mode === id ? 'bg-surface-raised text-fg ring-1 ring-line-strong' : 'text-fg-muted hover:text-fg'
                    )}
                    aria-label={label}
                  >
                    {/* a shorter label on phones, so the header stays on one line */}
                    <span className="sm:hidden">{short}</span>
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close viewer"
                className="grid size-10 place-items-center rounded-full text-fg-muted transition-colors hover:bg-hover hover:text-fg"
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          </header>
          <div className="min-h-0 flex-1 bg-[radial-gradient(60%_60%_at_50%_45%,rgb(201_162_77/0.07),transparent_70%)]">
            {mode === 'zoom' ? <ZoomStage key={image.url} image={image} title={title} /> : <RoomStage image={image} title={title} />}
          </div>
        </div>
      )}
    </dialog>
  );
}
