import { useEffect, useState } from 'react';
import { imageUrl } from '@/lib/images';

const cache = new Map();

/** '#rrggbb' → 'r g b' (for rgb(var / alpha) in CSS). */
export function hexToRgbTriplet(hex) {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? '');
  return match ? match.slice(1).map((h) => parseInt(h, 16)).join(' ') : null;
}

/**
 * The artwork's vivid tone from RGBA pixel data: a plain average turns colourful work with a
 * dark background into muddy grey, so we average only the most saturated, brightest quarter.
 */
export function vividColor(data) {
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;
    pixels.push({ r, g, b, score: saturation * (max / 255) });
  }
  if (!pixels.length) return null;
  pixels.sort((a, b) => b.score - a.score);
  const top = pixels.slice(0, Math.max(1, Math.ceil(pixels.length / 4)));
  const avg = (key) => Math.round(top.reduce((sum, p) => sum + p[key], 0) / top.length);
  return `${avg('r')} ${avg('g')} ${avg('b')}`;
}

/** Colour of a tiny copy of the image (needs a CORS-enabled host such as Cloudinary). */
function sampleColor(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 8;
        canvas.height = 8;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 8, 8);
        resolve(vividColor(ctx.getImageData(0, 0, 8, 8).data));
      } catch {
        resolve(null); // canvas tainted (host without CORS): no ambient colour
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * The artwork's colour as an 'r g b' triplet, for ambient glows. Uses the colour stored at
 * upload when available; otherwise samples a tiny copy where the image host allows it.
 */
export function useAmbientColor(image) {
  const stored = hexToRgbTriplet(image?.color);
  // Cloudinary and picsum both send CORS headers, so a tiny copy can be sampled on a canvas
  const url = image?.url && /res\.cloudinary\.com|picsum\.photos/.test(image.url) ? imageUrl(image, 16) : null;
  const [sampled, setSampled] = useState(() => (url ? cache.get(url) ?? null : null));

  useEffect(() => {
    if (stored || !url) return undefined;
    if (cache.has(url)) {
      setSampled(cache.get(url));
      return undefined;
    }
    let active = true;
    sampleColor(url).then((color) => {
      cache.set(url, color);
      if (active) setSampled(color);
    });
    return () => {
      active = false;
    };
  }, [stored, url]);

  return stored ?? sampled;
}
