import { z } from 'zod';
import { objectId } from './common.js';

export const createOrderBody = z.object({ auctionId: objectId });

/** What Razorpay Checkout hands back after a successful payment. */
export const verifyPaymentBody = z.object({
  razorpay_order_id: z.string().trim().regex(/^order_[A-Za-z0-9]{6,40}$/, 'Invalid order id'),
  razorpay_payment_id: z.string().trim().regex(/^pay_[A-Za-z0-9]{6,40}$/, 'Invalid payment id'),
  razorpay_signature: z.string().trim().regex(/^[a-f0-9]{64}$/, 'Invalid signature'),
});
