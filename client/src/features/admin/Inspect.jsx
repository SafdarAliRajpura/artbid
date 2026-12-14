import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { Badge, Button } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { mediumLabel, ARTWORK_STATUS_LABELS } from '@/lib/media';
import { FramedArtwork3D } from '@/features/auctions/FramedArtwork3D';
import { cn } from '@/lib/cn';
import { Icon } from './icons';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Full detail: drag to move, scroll or pinch to zoom, double-click to toggle. */
function ZoomView({ image, alt }) {
  const [view, setView] = useState({ scale: 1.6, x: 0, y: 0 });
  const drag = useRef(null);
  const pointers = useRef(new Map());
  const box = useRef(null);
  const limit = (v) => {
    const el = box.current;
    if (!el) return v;
    const mx = ((v.scale - 1) * el.clientWidth) / 2;
    const my = ((v.scale - 1) * el.clientHeight) / 2;
    return { ...v, x: clamp(v.x, -mx, mx), y: clamp(v.y, -my, my) };
  };
  return (
    <div
      ref={box}
      className="relative h-[70vh] cursor-grab touch-none overflow-hidden rounded-lg bg-[#0b0b0d] active:cursor-grabbing"
      onWheel={(e) => setView((v) => limit({ ...v, scale: clamp(v.scale * (1 - e.deltaY * 0.0015), 1, 6) }))}
      onDoubleClick={() => setView((v) => (v.scale > 1.2 ? { scale: 1, x: 0, y: 0 } : { scale: 2.5, x: 0, y: 0 }))}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        drag.current = { x: e.clientX, y: e.clientY, view, dist: null };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pts = [...pointers.current.values()];
        if (pts.length === 2) {
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          drag.current.dist ??= dist;
          setView(limit({ ...drag.current.view, scale: clamp((drag.current.view.scale * dist) / drag.current.dist, 1, 6) }));
          return;
        }
        setView(
          limit({
            ...drag.current.view,
            x: drag.current.view.x + e.clientX - drag.current.x,
            y: drag.current.view.y + e.clientY - drag.current.y,
          })
        );
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId);
        if (!pointers.current.size) drag.current = null;
      }}
    >
      <img
        src={image?.url}
        alt={alt}
        draggable="false"
        className="absolute inset-0 size-full object-contain transition-transform duration-75"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
      />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs text-white/80">
        {Math.round(view.scale * 100)}% · drag to move, scroll to zoom, double-click to reset
      </div>
    </div>
  );
}

/**
 * Look at an artwork properly before deciding on it: in a 3D gold frame that turns with the
 * cursor, or zoomed right in to check details. ← → move through the list.
 */
export function Inspect({ items, index, onIndex, onClose, onToggleHidden, onArtist }) {
  const ref = useRef(null);
  const [zoom, setZoom] = useState(false);
  const w = index != null ? items[index] : null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (w && !dialog.open) dialog.showModal();
    if (!w && dialog.open) dialog.close();
  }, [w]);
  useEffect(() => setZoom(false), [index]);

  useEffect(() => {
    if (!w) return undefined;
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      if (e.key === 'ArrowRight' && index < items.length - 1) onIndex(index + 1);
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
      if (e.key.toLowerCase() === 'z') setZoom((z) => !z);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [w, index, items.length, onIndex]);

  const image = w?.image;
  return (
    <dialog
      ref={ref}
      aria-label={w ? `Inspect ${w.title}` : 'Inspect artwork'}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(72rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-fg shadow-frame backdrop:bg-canvas/85 backdrop:backdrop-blur-md open:motion-safe:animate-scale-in"
    >
      {w && (
        <div className="grid gap-6 p-5 lg:grid-cols-[1fr_18rem] lg:p-6">
          <div className="min-w-0">
            {zoom ? (
              <ZoomView image={image} alt={w.title} />
            ) : (
              <div className={cn('mx-auto', w.hidden && 'grayscale')}>
                <FramedArtwork3D image={image} alt={w.title} />
              </div>
            )}
          </div>
          <div className="flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <p className="eyebrow text-fg-subtle">
                {index + 1} of {items.length}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="-mr-2 -mt-2 inline-flex size-9 items-center justify-center rounded-full text-fg-muted hover:bg-hover hover:text-fg"
                aria-label="Close"
              >
                <Icon name="close" />
              </button>
            </div>
            <h2 className="mt-1 font-display text-3xl leading-tight text-fg">{w.title}</h2>
            <button
              type="button"
              onClick={() => onArtist(w)}
              className="mt-1 self-start text-sm text-accent underline-offset-4 hover:underline"
            >
              {w.artist}
            </button>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone={w.status === 'sold' ? 'accent' : w.status === 'in_auction' ? 'live' : 'success'}>
                {ARTWORK_STATUS_LABELS[w.status] ?? w.status}
              </Badge>
              {w.hidden && <Badge tone="warning">Hidden</Badge>}
            </div>
            <dl className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-fg-subtle">Medium</dt>
                <dd className="text-fg">{mediumLabel(w.medium)}</dd>
              </div>
              {image?.width && (
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-subtle">Image</dt>
                  <dd className="tabular-nums text-fg">
                    {image.width} × {image.height} px
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-fg-subtle">Uploaded</dt>
                <dd className="text-fg">{formatDateTime(w.createdAt)}</dd>
              </div>
            </dl>
            {w.hidden && w.hiddenReason && (
              <p className="mt-4 rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">Hidden: {w.hiddenReason}</p>
            )}

            <div className="mt-6 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setZoom((z) => !z)}>
                <Icon name="search" className="size-4" /> {zoom ? 'Back to the frame' : 'Zoom in'}
              </Button>
              <Button size="sm" variant={w.hidden ? 'outline' : 'ghost-danger'} onClick={() => onToggleHidden(w)}>
                <Icon name={w.hidden ? 'eye' : 'eyeOff'} className="size-4" /> {w.hidden ? 'Show again' : 'Hide'}
              </Button>
              {!w.hidden && (
                <Button as={Link} to={paths.artwork(w.id)} size="sm" variant="ghost">
                  <Icon name="site" className="size-4" /> Public page
                </Button>
              )}
            </div>

            <div className="mt-auto flex items-center justify-between gap-2 pt-6">
              <Button size="sm" variant="ghost" disabled={index === 0} onClick={() => onIndex(index - 1)}>
                <span aria-hidden="true">←</span> Previous
              </Button>
              <span className="text-xs text-fg-subtle">← → keys · Z to zoom</span>
              <Button size="sm" variant="ghost" disabled={index === items.length - 1} onClick={() => onIndex(index + 1)}>
                Next <span aria-hidden="true">→</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
