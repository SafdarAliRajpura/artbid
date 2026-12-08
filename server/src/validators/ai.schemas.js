import { z } from 'zod';
import { MEDIUMS } from '../config/constants.js';
import { LANGUAGES } from '../services/ai/translate.js';

export const searchBody = z.object({
  q: z.string().trim().min(2, 'Ask in a few words').max(200, 'Keep it under 200 characters'),
});

export const priceGuideQuery = z.object({ medium: z.enum(MEDIUMS) });

export const askBody = z.object({
  question: z.string().trim().min(2, 'Ask in a few words').max(300, 'Keep it under 300 characters'),
  // the last few turns, so follow-ups make sense; only text the page itself showed
  history: z
    .array(z.object({ role: z.enum(['collector', 'guide']), text: z.string().trim().min(1).max(1500) }))
    .max(12)
    .default([]),
});

export const translationQuery = z.object({ lang: z.enum(Object.keys(LANGUAGES)) });
