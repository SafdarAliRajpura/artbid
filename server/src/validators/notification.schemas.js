import { z } from 'zod';
import { NOTIFICATION_TYPES } from '../config/constants.js';
import { before, page, limit } from './common.js';

export const listNotificationsQuery = z.object({
  unread: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  type: z.enum(Object.values(NOTIFICATION_TYPES)).optional(),
  page,
  before,
  limit: limit(50, 20),
});
