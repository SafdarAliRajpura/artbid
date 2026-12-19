import { z } from 'zod';
import { AUCTION_PAYMENT } from '../config/constants.js';
import { limit, page } from './common.js';

export const purchasesQuery = z.object({ page, limit: limit(48, 12) });

export const earningsQuery = z.object({
  page,
  limit: limit(48, 12),
  status: z.enum([AUCTION_PAYMENT.AWAITING, AUCTION_PAYMENT.PAID, AUCTION_PAYMENT.REFUNDED]).optional(),
});
