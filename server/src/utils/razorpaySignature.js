import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Razorpay signatures are HMAC-SHA256 hex digests. Both checks compare in constant time, so the
 * response time never reveals how much of a forged signature was right.
 */

export const hmacHex = (secret, data) => createHmac('sha256', secret).update(data).digest('hex');

export function safeEqualHex(expected, actual) {
  if (typeof expected !== 'string' || typeof actual !== 'string' || expected.length !== actual.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

/** Checkout's handler signature: HMAC(key_secret, "order_id|payment_id"). */
export function verifyPaymentSignature({ orderId, paymentId, signature }, keySecret) {
  if (!keySecret || !orderId || !paymentId) return false;
  return safeEqualHex(hmacHex(keySecret, `${orderId}|${paymentId}`), signature);
}

/** Webhook signature: HMAC(webhook_secret, exact raw request body). */
export function verifyWebhookSignature(rawBody, signature, webhookSecret) {
  if (!webhookSecret || !Buffer.isBuffer(rawBody) || !rawBody.length) return false;
  return safeEqualHex(hmacHex(webhookSecret, rawBody), signature);
}
