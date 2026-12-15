import { env } from '../../config/env.js';
import { processImage } from './process.js';
import * as local from './local.js';
import * as cloud from './cloudinary.js';

const driver = env.storageDriver === 'cloudinary' ? cloud : local;

/** Process + store one image. kind: 'artworks' | 'avatars' | 'covers' */
export async function saveImage(buffer, kind) {
  const processed = await processImage(buffer, kind);
  const stored = await driver.save(processed, kind);
  return {
    ...stored,
    original: processed.original,
    ...(processed.color && { color: processed.color }),
    ...(processed.palette && { palette: processed.palette }),
  };
}

/** Saves several images; if any fails, already-saved ones are removed. */
export async function saveImages(files, kind) {
  const saved = [];
  try {
    for (const file of files) saved.push(await saveImage(file.buffer, kind));
    return saved;
  } catch (err) {
    await Promise.allSettled(saved.map((img) => deleteImage(img.publicId)));
    throw err;
  }
}

/** Works for both drivers thanks to the id prefix. Seeded images (empty id) are skipped. */
export async function deleteImage(publicId) {
  if (!publicId) return;
  if (publicId.startsWith('local:')) return local.remove(publicId);
  if (publicId.startsWith('cloudinary:')) return cloud.remove(publicId);
}
