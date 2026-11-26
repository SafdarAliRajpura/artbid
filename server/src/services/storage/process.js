import sharp from 'sharp';
import { ApiError } from '../../utils/ApiError.js';

const PRESETS = {
  artworks: { width: 2400, height: 2400, fit: 'inside' },
  avatars: { width: 400, height: 400, fit: 'cover' },
  covers: { width: 2400, height: 800, fit: 'cover' },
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

const INVALID = 'One of the images could not be processed. Please upload a valid JPG, PNG, WebP, AVIF or GIF file.';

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
    throw ApiError.badRequest(INVALID);
  }
  if (!isAllowedFormat(meta)) throw ApiError.badRequest(INVALID);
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

    return { buffer: data, width: info.width, height: info.height, original };
  } catch {
    throw ApiError.badRequest(INVALID);
  }
}
