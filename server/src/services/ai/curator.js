import fs from 'node:fs/promises';
import path from 'node:path';
import { Artwork, Auction } from '../../models/index.js';
import { AUCTION_STATUS, MEDIUMS } from '../../config/constants.js';
import { UPLOAD_DIR } from '../../config/paths.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { askJson, imageBlock } from './claude.js';

/**
 * The AI curator: it drafts an artwork's details from its photo (for the upload form), and it
 * writes the short curator's note shown on each artwork page. Notes are written once and kept.
 */

const MEDIUM_NAMES = {
  'digital-painting': 'digital painting',
  painting: 'painting (physical: oil, acrylic, watercolour, gouache...)',
  printmaking: 'printmaking (woodblock, etching, screen print...)',
  illustration: 'illustration',
  '3d': '3D render or sculpture',
  photography: 'photography',
  generative: 'generative or algorithmic art',
  'pixel-art': 'pixel art',
  'mixed-media': 'mixed media',
  other: 'other',
};

const clean = (s, max) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
const word = (s) => clean(s, 30).toLowerCase().replace(/^#/, '');
const unique = (list) => [...new Set(list.filter(Boolean))];

/* ---------- draft an artwork's details from its photo ---------- */

const DRAFT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['titles', 'description', 'medium', 'tags'],
  properties: {
    titles: { type: 'array', items: { type: 'string' }, description: 'Three short title ideas' },
    description: { type: 'string', description: '2 short paragraphs, 70-120 words in all' },
    medium: { type: 'string', enum: MEDIUMS },
    tags: { type: 'array', items: { type: 'string' }, description: '6 to 8 single lowercase words' },
  },
};

const DRAFT_SYSTEM = `You help artists list their work on ArtBid, an online art auction house.
From a photo of an artwork, draft its listing:
- titles: three short, evocative title ideas (2-5 words each), not generic ("Untitled", "Abstract Art").
- description: two short paragraphs, 70-120 words in all, in the third person, for collectors: what the work shows, how it is made (colour, light, composition, technique), and the feeling it leaves. Describe only what is visible: never invent the artist's biography, the work's history, exhibitions, materials you can't see, or its value.
- medium: the closest from the list. Mediums: ${MEDIUMS.map((m) => `${m} = ${MEDIUM_NAMES[m]}`).join('; ')}.
- tags: 6-8 single lowercase words a collector might search for (subject, setting, style, colours, mood). No hashtags.
Write in plain British English.`;

/** Title ideas, a description, the medium and tags for a new artwork, from its photo. */
export async function draftFromImage(buffer) {
  const draft = await askJson({
    label: 'draft',
    system: DRAFT_SYSTEM,
    content: [await imageBlock(buffer), { type: 'text', text: 'Draft the listing for this artwork.' }],
    schema: DRAFT_SCHEMA,
    effort: 'low',
  });
  return {
    titles: unique((draft.titles ?? []).map((t) => clean(t, 120)).filter((t) => t.length >= 2)).slice(0, 3),
    // keep its paragraphs, tidy the spaces inside them
    description: String(draft.description ?? '')
      .split(/\n\s*\n/)
      .map((p) => clean(p, 2000))
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 2000),
    medium: MEDIUMS.includes(draft.medium) ? draft.medium : 'other',
    tags: unique((draft.tags ?? []).map(word).filter((t) => /^[\p{L}\p{N}][\p{L}\p{N} -]*$/u.test(t))).slice(0, 8),
  };
}

/* ---------- the curator's note on an artwork page ---------- */

const NOTE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['note', 'mood', 'palette', 'keywords'],
  properties: {
    note: { type: 'string', description: '2-3 sentences, 45-80 words' },
    mood: { type: 'string', description: '1-3 words' },
    palette: {
      type: 'array',
      description: 'The 4 main colours, most present first',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'hex'],
        properties: { name: { type: 'string' }, hex: { type: 'string', description: '#rrggbb' } },
      },
    },
    keywords: { type: 'array', items: { type: 'string' }, description: '10-16 single lowercase words' },
  },
};

const NOTE_SYSTEM = `You are the curator at ArtBid, an online art auction house. For an artwork's page, write a short curator's note: 2-3 sentences, 45-80 words, that help a collector look closer. Point out what is worth noticing: composition, light, colour, technique, the movement or tradition it recalls, and the mood. Warm and specific, never gushing; no clichés such as "a feast for the eyes" or "masterpiece". Don't repeat the artist's own description, and don't state facts about the work's history, provenance, value or authenticity.
Also give:
- mood: 1-3 words (for example "quiet, wistful").
- palette: its 4 main colours, most present first, each with a plain name ("ink blue") and its hex code.
- keywords: 10-16 single lowercase words for search: the subjects, setting, season or time of day, style or movement, colours and mood.
Write in plain British English.`;

/** The artwork's cover image as bytes: from the uploads folder, or fetched from the image host. */
async function coverBytes(artwork) {
  const url = artwork.images?.[0]?.url;
  if (!url) throw ApiError.notFound('This artwork has no image');
  if (url.startsWith('/uploads/')) {
    const file = path.resolve(UPLOAD_DIR, url.slice('/uploads/'.length));
    if (!file.startsWith(UPLOAD_DIR + path.sep)) throw ApiError.notFound('Image not found');
    return fs.readFile(file);
  }
  if (!/^https:\/\//.test(url)) throw ApiError.notFound('Image not found');
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new ApiError(502, "The artwork's image couldn't be loaded");
  return Buffer.from(await res.arrayBuffer());
}

const HEX = /^#[0-9a-f]{6}$/i;

async function writeNote(artwork) {
  const context = [
    `Title: ${artwork.title}`,
    artwork.profile?.displayName && `Artist: ${artwork.profile.displayName}`,
    `Medium: ${MEDIUM_NAMES[artwork.medium] ?? artwork.medium}`,
    artwork.year && `Year: ${artwork.year}`,
    artwork.description && `The artist's description: ${artwork.description}`,
  ]
    .filter(Boolean)
    .join('\n');
  const raw = await askJson({
    label: 'curator note',
    system: NOTE_SYSTEM,
    content: [await imageBlock(await coverBytes(artwork)), { type: 'text', text: context }],
    schema: NOTE_SCHEMA,
    effort: 'low',
  });
  return {
    text: clean(raw.note, 1200),
    mood: clean(raw.mood, 60).toLowerCase(),
    palette: (raw.palette ?? [])
      .filter((c) => HEX.test(c?.hex ?? ''))
      .slice(0, 5)
      .map((c) => ({ name: clean(c.name, 30).toLowerCase(), hex: c.hex.toLowerCase() })),
    keywords: unique((raw.keywords ?? []).map(word).filter((k) => /^[\p{L}\p{N}-]+$/u.test(k))).slice(0, 16),
    model: env.ai.model,
    generatedAt: new Date(),
  };
}

// one note per artwork at a time: a second visitor waits for the first one's note
const writing = new Map();

/**
 * The curator's note for a public artwork: the saved one, or a new one written (and saved) now.
 * Hidden artworks get no note.
 */
export async function curatorNote(artworkId) {
  const artwork = await Artwork.findById(artworkId)
    .select('+curatorNote title description medium year images hidden profile')
    .populate('profile', 'displayName');
  if (!artwork || artwork.hidden) throw ApiError.notFound('Artwork not found');
  if (artwork.curatorNote?.text) return artwork.curatorNote.toObject();

  const key = String(artwork._id);
  if (!writing.has(key)) {
    const job = writeNote(artwork)
      .then(async (note) => {
        await Artwork.updateOne({ _id: artwork._id }, { $set: { curatorNote: note } });
        return note;
      })
      .finally(() => writing.delete(key));
    writing.set(key, job);
  }
  return writing.get(key);
}

/** Writes notes for a new artwork in the background, so its page has one ready. Never throws. */
export function noteInBackground(artworkId) {
  curatorNote(artworkId).catch((err) => {
    if (err.statusCode !== 503) console.error(`✖ Curator note for ${artworkId}:`, err.message);
  });
}

/* ---------- price guide: what similar works sold for ---------- */

const quantile = (sorted, q) => {
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
};
const roundTo = (value, step) => Math.max(step, Math.round(value / step) * step);

/**
 * What sold works in the same medium fetched (or, with fewer than 3 of those, any sold work):
 * the middle half of their prices, and an opening bid a little under the low end, so bidding
 * has room to climb. Null when nothing has sold yet.
 */
export async function priceGuide(medium) {
  const sold = await Auction.aggregate([
    { $match: { status: AUCTION_STATUS.ENDED, winner: { $ne: null } } },
    { $lookup: { from: 'artworks', localField: 'artwork', foreignField: '_id', as: 'work' } },
    { $project: { price: '$currentPrice', medium: { $first: '$work.medium' } } },
  ]);
  const same = sold.filter((s) => s.medium === medium);
  const pool = same.length >= 3 ? same : sold;
  if (!pool.length) return null;
  const prices = pool.map((s) => s.price).sort((a, b) => a - b);
  const low = quantile(prices, 0.25);
  const high = quantile(prices, 0.75);
  return {
    medium,
    sameMedium: same.length >= 3,
    sales: pool.length,
    low: roundTo(low, 500),
    median: roundTo(quantile(prices, 0.5), 500),
    high: roundTo(high, 500),
    suggested: roundTo(low * 0.8, 500),
  };
}
