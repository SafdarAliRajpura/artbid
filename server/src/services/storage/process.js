import sharp from 'sharp';
import { ApiError } from '../../utils/ApiError.js';

const PRESETS = {
  artworks: { width: 2400, height: 2400, fit: 'inside' },
  avatars: { width: 400, height: 400, fit: 'cover' },
  covers: { width: 2400, height: 800, fit: 'cover' },
};

/**
 * Validates + normalises an upload: auto-rotate from EXIF, resize per preset,
 * strip metadata (incl. GPS), encode as WebP.
 */
export async function processImage(buffer, kind) {
  const preset = PRESETS[kind] ?? PRESETS.artworks;

  try {
    const meta = await sharp(buffer).metadata();
    const rotated = (meta.orientation ?? 1) >= 5;
    const original = {
      width: rotated ? meta.height : meta.width,
      height: rotated ? meta.width : meta.height,
    };

    const { data, info } = await sharp(buffer, { failOn: 'error' })
      .rotate()
      .resize({ ...preset, withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });

    return { buffer: data, width: info.width, height: info.height, original };
  } catch {
    throw ApiError.badRequest('One of the images could not be processed. Please upload a valid JPG, PNG, WebP or AVIF file.');
  }
}
