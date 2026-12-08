import { createHash } from 'node:crypto';
import { Artwork } from '../../models/index.js';
import { ApiError } from '../../utils/ApiError.js';
import { curatorNote } from './curator.js';
import { askJson } from './model.js';

/**
 * "Read it in Hindi": an artwork's description and curator's note in an Indian language. Each
 * translation is made once by the AI and saved on the artwork, so every later reader gets it
 * instantly. When the description or note changes, it's translated afresh.
 */

export const LANGUAGES = Object.freeze({
  hi: 'Hindi',
  gu: 'Gujarati',
  mr: 'Marathi',
  ta: 'Tamil',
  bn: 'Bengali',
});

const TRANSLATION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['description', 'note', 'mood'],
  properties: {
    description: { type: 'string' },
    note: { type: 'string' },
    mood: { type: 'string' },
  },
};

const systemFor = (language) =>
  `You translate an art gallery's text from English into ${language}, in its native script, for collectors in India. Write natural, warm ${language} as a good gallery would, not a word-for-word rendering. Keep names of artists, artworks, places and art movements as they are usually written in ${language} (transliterate if there's no common form). Keep paragraph breaks. Translate exactly what's there: add nothing, explain nothing, leave nothing out. An empty field stays empty.`;

const fingerprint = (source) => createHash('sha256').update(JSON.stringify(source)).digest('hex').slice(0, 16);

// one translation per artwork and language at a time: a second reader waits for the first
const translating = new Map();

/** GET /api/artworks/:id/translation?lang= */
export async function translation(artworkId, lang) {
  const artwork = await Artwork.findById(artworkId).select('+curatorNote +translations description hidden');
  if (!artwork || artwork.hidden) throw ApiError.notFound('Artwork not found');

  // the note is part of what's read, so make sure it exists (it's written once and kept)
  const note = artwork.curatorNote?.text ? artwork.curatorNote : await curatorNote(artworkId);
  const source = { description: artwork.description ?? '', note: note.text ?? '', mood: note.mood ?? '' };
  const key = fingerprint(source);

  const kept = artwork.translations?.find((t) => t.lang === lang && t.source === key);
  if (kept) return { lang, description: kept.description, note: kept.note, mood: kept.mood };

  const job = `${artworkId}:${lang}:${key}`;
  if (!translating.has(job)) {
    translating.set(
      job,
      (async () => {
        const raw = await askJson({
          label: `translate ${lang}`,
          system: systemFor(LANGUAGES[lang]),
          content: [{ text: JSON.stringify(source) }],
          schema: TRANSLATION_SCHEMA,
          effort: 'minimal',
          maxTokens: 6000,
        });
        const text = (value, max, had) =>
          had
            ? String(value ?? '')
                .trim()
                .slice(0, max)
            : '';
        const done = {
          lang,
          description: text(raw.description, 6000, source.description),
          note: text(raw.note, 3000, source.note),
          mood: text(raw.mood, 120, source.mood),
          source: key,
          generatedAt: new Date(),
        };
        if ((source.description && !done.description) || (source.note && !done.note)) {
          throw new ApiError(502, "The AI couldn't translate this just now. Please try again.");
        }
        // replace any older translation into this language
        await Artwork.updateOne({ _id: artwork._id }, { $pull: { translations: { lang } } });
        await Artwork.updateOne({ _id: artwork._id }, { $push: { translations: done } });
        return { lang, description: done.description, note: done.note, mood: done.mood };
      })().finally(() => translating.delete(job))
    );
  }
  return translating.get(job);
}
