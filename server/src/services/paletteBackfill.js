import fs from 'node:fs/promises';
import path from 'node:path';
import { Artwork } from '../models/index.js';
import { UPLOAD_DIR } from '../config/paths.js';
import { extractPalette } from './palette.js';

/**
 * Works out the palette of artworks that don't have one yet (uploaded before Colour Match, or
 * seeded), a few at a time in the background after the server starts. New uploads get theirs at
 * upload, so after the first run this finds nothing and costs one small query.
 */

const BATCH = 10;
const PAUSE_MS = 800; // between works, to stay gentle on a small server
const TIMEOUT_MS = 15_000;
const MAX_BYTES = 20 * 1024 * 1024;

let running = false;
const failed = new Set(); // ids that couldn't be read this run; they're tried again next start

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A small Cloudinary copy is plenty for a palette, and much quicker to fetch. */
export function paletteSourceUrl(url) {
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url)
    ? url.replace('/image/upload/', '/image/upload/f_jpg,w_400/')
    : url;
}

async function loadImage(url) {
  if (url.startsWith('/uploads/')) {
    const file = path.resolve(UPLOAD_DIR, url.slice('/uploads/'.length));
    if (!file.startsWith(UPLOAD_DIR + path.sep)) return null; // path traversal guard
    return fs.readFile(file);
  }
  if (!url.startsWith('https://')) return null;
  const response = await fetch(paletteSourceUrl(url), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (Number(response.headers.get('content-length') ?? 0) > MAX_BYTES) return null;
  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer.length > MAX_BYTES ? null : buffer;
}

/** Fills in missing palettes; resolves to how many were added. Safe to call more than once. */
export async function backfillPalettes({ pauseMs = PAUSE_MS, log = console } = {}) {
  if (running) return 0;
  running = true;
  let added = 0;
  try {
    for (;;) {
      const batch = await Artwork.find({ palette: { $exists: false }, _id: { $nin: [...failed] } })
        .select('images')
        .limit(BATCH)
        .lean();
      if (!batch.length) break;

      for (const work of batch) {
        try {
          const buffer = await loadImage(work.images?.[0]?.url ?? '');
          const palette = buffer ? await extractPalette(buffer) : null;
          if (palette) {
            await Artwork.updateOne({ _id: work._id, palette: { $exists: false } }, { $set: { palette } });
            added += 1;
          } else failed.add(String(work._id));
        } catch (err) {
          failed.add(String(work._id));
          log.warn?.(`ℹ Couldn't work out the palette of artwork ${work._id}: ${err.message}`);
        }
        if (pauseMs) await sleep(pauseMs);
      }
    }
  } finally {
    running = false;
  }
  if (added) log.log?.(`✔ Worked out colour palettes for ${added} artwork${added === 1 ? '' : 's'}`);
  return added;
}
