import { z } from 'zod';
import { AUCTION_STATUS, LIMITS, PAYMENT_STATUS, ROLES } from '../config/constants.js';
import { csvOf, limit, page, searchText } from './common.js';

const reason = z
  .string()
  .trim()
  .min(3, 'Say briefly why (at least 3 characters)')
  .max(300, 'Keep the reason under 300 characters');
const flag = z.enum(['true', 'false']).transform((v) => v === 'true');

export const overviewQuery = z.object({
  days: z.coerce
    .number()
    .int()
    .pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]))
    .default(30),
});
export const activityQuery = z.object({ limit: limit(60, 30) });
export const pageQuery = z.object({ page, limit: limit(50, 20) });

export const auctionsQuery = z.object({
  status: csvOf(Object.values(AUCTION_STATUS)).optional(),
  q: searchText.optional(),
  page,
  limit: limit(50, 20),
});
export const cancelBody = z.object({ reason });

export const usersQuery = z.object({
  q: searchText.optional(),
  role: z.enum(Object.values(ROLES)).optional(),
  active: flag.optional(),
  page,
  limit: limit(50, 20),
});
export const userActiveBody = z.object({ active: z.boolean(), reason });

export const artworksQuery = z.object({ q: searchText.optional(), hidden: flag.optional(), page, limit: limit(50, 20) });
export const artworkHiddenBody = z.object({ hidden: z.boolean(), reason });

export const paymentsQuery = z.object({ status: csvOf(Object.values(PAYMENT_STATUS)).optional(), page, limit: limit(50, 20) });
export const refundBody = z.object({
  // rupees; leave out to refund everything that's left
  amount: z.coerce
    .number()
    .positive('Enter an amount above zero')
    .max(LIMITS.MAX_PRICE)
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Use at most 2 decimal places')
    .optional(),
  reason,
});

export const messagesQuery = z.object({ state: z.enum(['open', 'handled', 'all']).default('open'), page, limit: limit(50, 20) });
export const messageHandledBody = z.object({ handled: z.boolean() });
