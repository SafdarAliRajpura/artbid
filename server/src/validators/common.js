import { z } from 'zod';
import { LIMITS } from '../config/constants.js';

export const objectId = z.string().trim().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const idParams = z.object({ id: objectId });

export const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid slug');
export const slugParams = z.object({ slug });

export const page = z.coerce.number().int().min(1).default(1);
export const limit = (max = 50, fallback = 12) => z.coerce.number().int().min(1).max(max).default(fallback);

export const money = z.coerce
  .number()
  .int('Amount must be a whole number')
  .min(1, 'Amount must be at least 1')
  .max(LIMITS.MAX_PRICE, 'Amount is too large');

export const searchText = z.string().trim().min(1).max(80);

export const optionalUrl = z.union([z.literal(''), z.string().trim().url('Must be a valid URL')]);

/** "live,ended" → ['live','ended'] validated against allowed values. */
export const csvOf = (values) =>
  z
    .string()
    .trim()
    .transform((s) => s.split(',').map((v) => v.trim()).filter(Boolean))
    .pipe(z.array(z.enum(values)).min(1));
