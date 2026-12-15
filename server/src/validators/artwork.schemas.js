import { z } from 'zod';
import { MEDIUMS, ARTWORK_STATUS, LIMITS } from '../config/constants.js';
import { objectId, page, limit, searchText, csvOf } from './common.js';

/** Accepts ['a','b'] (JSON) or "a, b" (multipart form field). */
const tagsField = z
  .union([z.array(z.string()), z.string()])
  .transform((value) =>
    (Array.isArray(value) ? value : value.split(','))
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean)
  )
  .pipe(
    z
      .array(z.string().max(30, 'Tags must be 30 characters or fewer'))
      .max(LIMITS.MAX_TAGS, `Up to ${LIMITS.MAX_TAGS} tags`)
  );

export const listArtworksQuery = z.object({
  q: searchText.optional(),
  medium: csvOf(MEDIUMS).optional(),
  tag: z.string().trim().toLowerCase().max(30).optional(),
  /** "city,dawn,urban": artworks with ANY of these tags (used by curated exhibitions). */
  tags: z
    .string()
    .trim()
    .toLowerCase()
    .transform((s) => [...new Set(s.split(',').map((t) => t.trim()).filter(Boolean))])
    .pipe(z.array(z.string().max(30)).min(1).max(20))
    .optional(),
  artist: objectId.optional(),
  status: csvOf(Object.values(ARTWORK_STATUS)).optional(),
  sort: z.enum(['newest', 'oldest', 'title']).default('newest'),
  page,
  limit: limit(48, 12),
});

/** "b5473a,336699": 1–3 colours, with or without "#", for Colour Match. */
const hexColour = z
  .string()
  .regex(/^#?[0-9a-f]{6}$/i, 'Colours are 6-digit hex codes')
  .transform((hex) => `#${hex.replace('#', '').toLowerCase()}`);

export const colourMatchQuery = z.object({
  colours: z
    .string()
    .trim()
    .transform((s) => s.split(',').map((c) => c.trim()).filter(Boolean))
    .pipe(z.array(hexColour).min(1, 'Pick a colour').max(3, 'Up to 3 colours'))
    .transform((list) => [...new Set(list)]),
  medium: csvOf(MEDIUMS).optional(),
  status: csvOf(Object.values(ARTWORK_STATUS)).optional(),
  limit: limit(48, 24),
});

const currentYear = new Date().getFullYear();

export const createArtworkBody = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(120),
  description: z.string().trim().max(2000).optional(),
  medium: z.enum(MEDIUMS),
  tags: tagsField.optional(),
  year: z.coerce.number().int().min(1000).max(currentYear + 1).optional(),
  width: z.coerce.number().int().positive().max(20000).optional(),
  height: z.coerce.number().int().positive().max(20000).optional(),
});

/** A process stage's name and note (the image comes as the multipart field "image"). */
export const processStageBody = z.object({
  label: z.string().trim().max(40, 'Keep the stage name under 40 characters').optional(),
  note: z.string().trim().max(280, 'Keep the note under 280 characters').optional(),
});

export const processStageParams = z.object({ id: objectId, stageId: objectId });

/** The stages' ids in their new order: every stage, once each. */
export const processOrderBody = z.object({
  ids: z.array(objectId).min(1).max(LIMITS.MAX_PROCESS_STAGES),
});

/** Edits: every field optional; year and dimensions may be sent as null to clear them. */
export const updateArtworkBody = createArtworkBody.partial().extend({
  year: createArtworkBody.shape.year.unwrap().nullable().optional(),
  width: createArtworkBody.shape.width.unwrap().nullable().optional(),
  height: createArtworkBody.shape.height.unwrap().nullable().optional(),
});
