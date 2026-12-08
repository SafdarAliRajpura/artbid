import { z } from 'zod';
import { MEDIUMS } from '../config/constants.js';

export const searchBody = z.object({
  q: z.string().trim().min(2, 'Ask in a few words').max(200, 'Keep it under 200 characters'),
});

export const priceGuideQuery = z.object({ medium: z.enum(MEDIUMS) });
