import { useAmbientColor } from '@/hooks/useAmbientColor';

/**
 * A soft wash of the artwork's own colour behind the page, so each lot feels like it has
 * its own room. Purely decorative; renders nothing when no colour is known.
 */
export function AmbientGlow({ image }) {
  const rgb = useAmbientColor(image);
  if (!rgb) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 motion-safe:animate-fade-in"
      style={{
        background: `radial-gradient(55% 45% at 28% 18%, rgb(${rgb} / 0.22), transparent 70%),
          radial-gradient(45% 40% at 85% 75%, rgb(${rgb} / 0.10), transparent 70%)`,
      }}
    />
  );
}
