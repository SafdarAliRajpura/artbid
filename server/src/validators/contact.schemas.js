import { z } from 'zod';
import { CONTACT_TOPICS } from '../config/constants.js';

// one line only: a name can't smuggle extra email headers or lines into the message
const oneLine = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !/[\r\n]/.test(v), 'Use a single line');

export const contactBody = z.object({
  name: oneLine(80).pipe(z.string().min(2, 'Please tell us your name')),
  email: z.string().trim().toLowerCase().max(254).email('Enter a valid email address'),
  topic: z.enum(Object.keys(CONTACT_TOPICS), { message: 'Choose a topic' }),
  reference: oneLine(200).optional().default(''),
  message: z
    .string()
    .trim()
    .min(20, 'Please write at least 20 characters so we can help')
    .max(2000, 'Please keep it under 2,000 characters'),
  // spam checks: a field people never see, and when the form was opened (ms since epoch)
  website: z.string().max(200).optional().default(''),
  openedAt: z.coerce.number().int().nonnegative().optional(),
});
