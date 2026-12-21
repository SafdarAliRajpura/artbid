import sharp from 'sharp';
import { ApiError } from '../../utils/ApiError.js';
import { extractPalette } from '../palette.js';

const PRESETS = {
  artworks: { width: 2400, height: 2400, fit: 'inside' },
  avatars: { width: 400, height: 400, fit: 'cover' },
  covers: { width: 2400, height: 800, fit: 'cover' },
  process: { width: 2000, height: 2000, fit: 'inside' },
};

/**
 * Formats we decode, judged from the file's real bytes (the browser-supplied MIME type is
 * easy to fake). Anything else — SVG, TIFF, HEIC, PDF … — is refused before its decoder
 * runs, which keeps the attack surface of libvips' many loaders out of reach.
 * AVIF is reported by libvips as "heif" with AV1 compression.
 */
const ALLOWED = new Set(['jpeg', 'png', 'webp', 'gif']);
const isAllowedFormat = (meta) => ALLOWED.has(meta.format) || (meta.format === 'heif' && meta.compression === 'av1');

/** Decompression-bomb guard: ~50 megapixels is far above any real artwork upload. */
export const MAX_INPUT_PIXELS = 50_000_000;

const hex = (n) => n.toString(16).padStart(2, '0');

/**
 * The artwork's vivid tone as #rrggbb (null if it can't be determined), for ambient glows.
 * The most common colour of art on a dark background is just black, so instead we sample an
 * 8×8 thumbnail and average the most saturated, brightest quarter of its pixels.
 */
export async function dominantColor(buffer) {
  try {
    const { data } = await sharp(buffer).resize(8, 8, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const pixels = [];
    for (let i = 0; i < data.length; i += 3) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const max = Math.max(r, g, b);
      const saturation = max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
      pixels.push({ r, g, b, score: saturation * (max / 255) });
    }
    pixels.sort((a, b) => b.score - a.score);
    const top = pixels.slice(0, Math.max(1, Math.ceil(pixels.length / 4)));
    const avg = (key) => Math.round(top.reduce((sum, p) => sum + p[key], 0) / top.length);
    return `#${hex(avg('r'))}${hex(avg('g'))}${hex(avg('b'))}`;
  } catch {
    return null;
  }
}

const FORMATS = 'Please upload a valid JPG, PNG, WebP, AVIF or GIF file.';
// artworks can arrive several at a time; a profile picture or cover is always one image
const invalid = (kind) =>
  `${kind === 'artworks' || kind === 'process' ? 'One of the images' : 'That image'} could not be processed. ${FORMATS}`;

/**
 * Validates + normalises an upload: checks the real format, auto-rotates from EXIF,
 * resizes per preset, strips metadata (incl. GPS) and encodes as WebP.
 */
export async function processImage(buffer, kind) {
  const preset = PRESETS[kind] ?? PRESETS.artworks;

  let meta;
  try {
    meta = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    throw ApiError.badRequest(invalid(kind));
  }
  if (!isAllowedFormat(meta)) throw ApiError.badRequest(invalid(kind));
  if ((meta.width ?? 0) * (meta.height ?? 0) > MAX_INPUT_PIXELS) {
    throw ApiError.badRequest('That image is too large. Please upload an image under 50 megapixels.');
  }

  try {
    const rotated = (meta.orientation ?? 1) >= 5;
    const original = {
      width: rotated ? meta.height : meta.width,
      height: rotated ? meta.width : meta.height,
    };

    const { data, info } = await sharp(buffer, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS, animated: false })
      .rotate()
      .resize({ ...preset, withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });

    return {
      buffer: data,
      width: info.width,
      height: info.height,
      original,
      color: await dominantColor(data),
      // artworks also get their palette, for Colour Match
      ...(kind === 'artworks' && { palette: await extractPalette(data) }),
    };
  } catch {
    throw ApiError.badRequest(invalid(kind));
  }
}
