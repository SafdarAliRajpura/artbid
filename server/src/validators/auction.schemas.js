import { z } from 'zod';
import { AUCTION_STATUS, LIMITS } from '../config/constants.js';
import { objectId, page, limit, money, csvOf } from './common.js';

const MINUTE = 60_000;
const DAY = 86_400_000;

export const AUCTION_SORTS = [
  'newest',
  'ending_soon',
  'starting_soon',
  'recently_ended',
  'price_high',
  'price_low',
  'most_bids',
];

export const listAuctionsQuery = z.object({
  status: csvOf(Object.values(AUCTION_STATUS)).optional(),
  artist: objectId.optional(),
  sort: z.enum(AUCTION_SORTS).default('newest'),
  page,
  limit: limit(48, 12),
});

export const createAuctionBody = z
  .object({
    artworkId: objectId,
    startingPrice: money,
    minIncrement: money.optional(),
    startTime: z.coerce.date(),
    endTime: z.coerce.date(),
  })
  .refine((d) => d.startTime.getTime() >= Date.now() - MINUTE, {
    message: 'Start time cannot be in the past',
    path: ['startTime'],
  })
  .refine((d) => d.endTime > d.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  })
  .refine((d) => d.endTime - d.startTime >= LIMITS.MIN_AUCTION_MINUTES * MINUTE, {
    message: `Auctions must run for at least ${LIMITS.MIN_AUCTION_MINUTES} minutes`,
    path: ['endTime'],
  })
  .refine((d) => d.endTime - d.startTime <= LIMITS.MAX_AUCTION_DAYS * DAY, {
    message: `Auctions can run for at most ${LIMITS.MAX_AUCTION_DAYS} days`,
    path: ['endTime'],
  });

export const placeBidBody = z.object({ amount: money });

export const listBidsQuery = z.object({
  page,
  limit: limit(100, 20),
});

export const myBidsQuery = z.object({
  filter: z.enum(['active', 'won', 'lost', 'all']).default('active'),
  page,
  limit: limit(48, 12),
});
