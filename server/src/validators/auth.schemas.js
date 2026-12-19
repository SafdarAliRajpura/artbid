import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import { optionalUrl } from './common.js';

const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(60, 'Name is too long');
const email = z.string().trim().toLowerCase().email('Enter a valid email address');

const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

export const registerBody = z.object({
  name,
  email,
  password: newPassword,
  role: z.enum([ROLES.ARTIST, ROLES.BIDDER]).default(ROLES.BIDDER),
});

export const loginBody = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const updateMeBody = z
  .object({
    name: name.optional(),
    avatarUrl: optionalUrl.optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Provide at least one field to update',
  });

export const changePasswordBody = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(200),
    newPassword,
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'Choose a password different from your current one',
    path: ['newPassword'],
  });
