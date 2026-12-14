import { z } from 'zod';
import { ARTWORK_STATUS, AUCTION_STATUS, LIMITS, PAYMENT_STATUS, ROLES } from '../config/constants.js';
import { before, csvOf, limit, objectId, optionalUrl, page, searchText } from './common.js';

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
export const pageQuery = z.object({ page, before, limit: limit(50, 20) });

export const auctionsQuery = z.object({
  status: csvOf(Object.values(AUCTION_STATUS)).optional(),
  overdue: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  q: searchText.optional(),
  page,
  limit: limit(50, 20),
});
export const cancelBody = z.object({ reason });

export const usersQuery = z.object({
  q: searchText.optional(),
  role: z.enum([ROLES.ARTIST, ROLES.BIDDER]).optional(),
  active: flag.optional(),
  verified: flag.optional(), // artists with (or without) the verified tick
  page,
  limit: limit(50, 20),
});
export const userActiveBody = z.object({ active: z.boolean(), reason });

export const artworksQuery = z.object({
  q: searchText.optional(),
  hidden: flag.optional(),
  status: z.enum(Object.values(ARTWORK_STATUS)).optional(),
  page,
  limit: limit(50, 20),
});
export const artworkHiddenBody = z.object({ hidden: z.boolean(), reason });

export const paymentsQuery = z.object({
  status: csvOf(Object.values(PAYMENT_STATUS)).optional(),
  page,
  before,
  limit: limit(50, 20),
});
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

export const messagesQuery = z.object({
  state: z.enum(['open', 'handled', 'all']).default('open'),
  page,
  before,
  limit: limit(50, 20),
});
export const messageHandledBody = z.object({ handled: z.boolean() });

export const daysQuery = (choices, fallback) =>
  z.object({ days: z.coerce.number().int().pipe(z.union(choices.map((d) => z.literal(d)))).default(fallback) });
export const constellationQuery = daysQuery([1, 7, 30], 7);
export const heatmapQuery = daysQuery([30, 90], 30);
export const flowQuery = daysQuery([30, 90], 30);

export const searchQuery = z.object({ q: z.string().trim().min(2, 'Type at least 2 characters').max(80) });
export const verifyBody = z.object({ verified: z.boolean(), reason });
export const runnerUpBody = z.object({ reason });

export const curationBody = z.object({
  featuredAuctionId: objectId.nullable().default(null),
  spotlightProfileId: objectId.nullable().default(null),
  pinnedArtworkIds: z.array(objectId).max(8, 'Pin up to 8 artworks').default([]),
});

const optionalDate = z
  .union([z.literal(''), z.null(), z.coerce.date()])
  .optional()
  .transform((v) => (v instanceof Date && !Number.isNaN(v.getTime()) ? v : null));

export const announcementBody = z.object({
  text: z.string().trim().min(3, 'Write at least a few words').max(160, 'Keep it under 160 characters'),
  link: z
    .union(
      [
        z.literal(''),
        optionalUrl,
        z
          .string()
          .trim()
          .regex(/^\/[\w\-/?=&#.%]*$/, 'Use a full link or a site path like /exhibitions'),
      ],
      { error: 'Use a full link (https://…) or a site path like /exhibitions' }
    )
    .default(''),
  linkLabel: z.string().trim().max(40, 'Keep the link text under 40 characters').default(''),
  tone: z.enum(['info', 'celebrate', 'warning']).default('info'),
  startsAt: optionalDate,
  endsAt: optionalDate,
});

export const exportParams = z.object({ kind: z.enum(['payments', 'users', 'auctions']) });
export const exportQuery = z.object({
  status: z.string().trim().max(80).optional(),
  role: z.enum([ROLES.ARTIST, ROLES.BIDDER]).optional(),
  active: flag.optional(),
  verified: flag.optional(),
  q: searchText.optional(),
  overdue: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
