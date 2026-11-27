import { useEffect, useRef, useState } from 'react';
import { imageUrl, isResizable, responsiveImage } from '@/lib/images';
import { cn } from '@/lib/cn';

/**
 * Blur-up image: a ~1 KB, 24 px copy shows instantly (blurred), and the full image fades in
 * over it once loaded — no grey boxes popping into artwork. Must sit inside a positioned,
 * overflow-hidden container. Falls back to a plain <img> for hosts we can't resize.
 */
export function ProgressiveImage({ image, sizes, width, className, alt = '', ...imgProps }) {
  const ref = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const progressive = isResizable(image);

  // A cached image can finish before React attaches onLoad
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setLoaded(true);
  }, []);

  const main = (
    <img
      ref={ref}
      {...responsiveImage(image, { sizes, width })}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={() => setLoaded(true)}
      // Callers include `opacity` in their transition (e.g. transition-[transform,opacity]) for the fade-in
      className={cn(className, progressive && 'relative', progressive && !loaded && 'opacity-0')}
      {...imgProps}
    />
  );

  if (!progressive) return main;

  return (
    <>
      {!loaded && (
        <img
          src={imageUrl(image, 24)}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full scale-110 object-cover blur-xl"
        />
      )}
      {main}
    </>
  );
}
