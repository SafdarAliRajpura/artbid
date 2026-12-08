import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/respond.js';
import { processImage } from '../services/storage/process.js';
import { curatorNote, draftFromImage, priceGuide } from '../services/ai/curator.js';
import { askTheGallery } from '../services/ai/search.js';
import { askAboutWork } from '../services/ai/guide.js';
import { translation } from '../services/ai/translate.js';

/** POST /api/ai/draft (artists) — multipart "image": title ideas, description, medium and tags. */
export async function draft(req, res) {
  if (!req.file) {
    throw ApiError.badRequest('Validation failed', [
      { field: 'image', in: 'body', message: 'Add a photo of the artwork' },
    ]);
  }
  // the same checks as an upload (a real JPG/PNG/WebP/AVIF/GIF, under 50 megapixels)
  const { buffer } = await processImage(req.file.buffer, 'artworks');
  ok(res, await draftFromImage(buffer));
}

/** GET /api/artworks/:id/curator-note */
export async function note(req, res) {
  ok(res, await curatorNote(req.valid.params.id));
}

/** POST /api/artworks/:id/ask — "Ask about this work". */
export async function ask(req, res) {
  ok(res, await askAboutWork(req.valid.params.id, req.valid.body));
}

/** GET /api/artworks/:id/translation?lang= — the description and curator's note, translated. */
export async function translate(req, res) {
  ok(res, await translation(req.valid.params.id, req.valid.query.lang));
}

/** GET /api/ai/price-guide?medium= (artists) — what similar works sold for. */
export async function guide(req, res) {
  ok(res, await priceGuide(req.valid.query.medium));
}

/** POST /api/ai/search — "Ask the gallery". */
export async function search(req, res) {
  ok(res, await askTheGallery(req.valid.body.q));
}
