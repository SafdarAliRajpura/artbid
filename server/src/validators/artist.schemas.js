import { z } from 'zod';
import { MEDIUMS, LIMITS } from '../config/constants.js';
import { page, limit, searchText, optionalUrl } from './common.js';

export const listArtistsQuery = z.object({
  q: searchText.optional(),
  page,
  limit: limit(50, 12),
});

export const updateProfileBody = z
  .object({
    displayName: z.string().trim().min(2).max(60),
    bio: z.string().trim().max(1000),
    location: z.string().trim().max(80),
    specialties: z.array(z.enum(MEDIUMS)).max(LIMITS.MAX_SPECIALTIES),
    socialLinks: z
      .object({
        website: optionalUrl,
        instagram: optionalUrl,
        behance: optionalUrl,
        x: optionalUrl,
      })
      .partial(),
  })
  .partial();
