import { cn } from '@/lib/cn';

/*
 * ArtBid brand mark: an "A" painted in two brush strokes, crossed by a gold signature swash.
 * The strokes use currentColor and the swash uses the theme's accent, so it adapts to day/night.
 * Paths were generated as pressure-tapered brush strokes (see docs/brand.md).
 */
export const STROKES = [
  'M14.2 55.5 15.3 54.5 16.3 53.4 17.2 52.0 18.7 49.7 20.8 45.8 21.9 43.1 22.7 41.4 23.7 38.5 24.7 36.3 25.8 33.2 26.4 31.9 29.1 24.6 30.9 18.0 31.2 16.4 31.5 15.3 32.3 11.2 32.4 9.9 30.7 9.1 29.5 10.3 27.4 13.1 26.8 14.0 25.2 16.3 24.6 17.4 23.2 19.5 22.2 21.3 19.0 27.3 15.8 34.8 15.2 36.6 14.7 37.8 14.5 38.7 13.9 40.6 13.6 42.0 12.8 45.0 12.4 47.9 12.0 49.7 11.8 52.5 11.9 54.6Z',
  'M30.6 9.9 31.0 12.5 32.2 17.3 32.6 18.4 32.9 19.7 34.3 24.1 34.7 26.0 35.4 28.8 35.8 30.9 36.4 32.5 37.5 36.4 38.2 38.1 38.8 39.8 39.5 41.0 40.3 42.7 41.3 44.5 42.0 45.9 42.9 47.2 43.4 48.1 45.5 51.5 47.5 54.6 48.5 55.9 52.9 53.9 52.6 53.1 52.4 52.2 52.1 51.5 51.8 50.4 51.4 49.6 50.8 47.9 49.8 45.6 49.0 43.8 48.4 42.3 47.8 41.0 47.3 39.6 45.2 34.9 44.8 33.6 43.4 30.5 42.9 28.8 41.4 25.3 40.7 23.3 38.7 19.2 36.2 14.7 34.4 11.8 33.3 10.2 32.4 9.2Z',
];
export const SWASH =
  'M5.2 41.6 7.0 41.7 10.6 41.4 16.6 40.6 18.0 40.5 18.8 40.4 20.1 40.4 23.3 40.1 24.5 40.2 27.5 39.9 28.8 39.7 31.6 39.4 33.0 39.1 34.9 38.8 36.4 38.4 40.0 37.5 46.0 35.8 47.9 35.1 49.8 34.6 55.6 32.9 57.5 32.2 60.1 31.3 59.9 30.7 56.8 30.9 42.7 32.5 36.1 33.0 35.2 33.1 33.8 33.1 32.4 33.3 28.3 33.4 27.4 33.5 26.5 33.5 23.9 33.8 21.7 34.2 20.8 34.3 19.5 34.6 17.4 35.2 16.1 35.8 15.2 36.0 12.1 37.1 10.9 37.6 9.7 38.0 8.3 38.6 6.4 39.5 4.9 40.4Z';

export function LogoMark({ className, title }) {
  return (
    <svg
      viewBox="4.4 8.6 56.2 47.8"
      className={cn('h-auto overflow-visible', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : 'true'}
      aria-label={title}
    >
      {STROKES.map((d) => (
        <path key={d.slice(0, 12)} d={d} fill="currentColor" />
      ))}
      <path
        d={SWASH}
        className="origin-center transition-[fill,transform] duration-500 ease-gallery [fill:var(--accent)] group-hover:translate-x-[1.5px] group-hover:[fill:var(--accent-hover)]"
      />
    </svg>
  );
}

/** Mark + wordmark. "Art" in Cormorant Garamond, "Bid" in its italic, in the accent gold. */
export function Logo({ className, markClassName = 'w-8', textClassName = 'text-2xl' }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark className={cn('shrink-0 text-fg', markClassName)} />
      <span className={cn('font-display font-semibold leading-none tracking-tight text-fg', textClassName)}>
        Art<em className="italic text-accent transition-colors duration-200 group-hover:text-accent-hover">Bid</em>
      </span>
    </span>
  );
}
