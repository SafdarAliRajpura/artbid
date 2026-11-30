import { ok, created } from '../utils/respond.js';
import { createOrder, handleWebhook, paymentSummary, verifyCheckout } from '../services/payment.service.js';

/** POST /payments/orders — the winner starts (or resumes) paying for a lot. */
export async function createOrderController(req, res) {
  created(res, await createOrder(req.user, req.valid.body.auctionId));
}

/** POST /payments/verify — Checkout's result, checked against its signature. */
export async function verifyPaymentController(req, res) {
  ok(res, await verifyCheckout(req.user, req.valid.body));
}

/** GET /payments/auctions/:id — the payment for a won lot (winner or artist). */
export async function getAuctionPaymentController(req, res) {
  ok(res, await paymentSummary(req.valid.params.id, req.user));
}

/**
 * POST /payments/webhook — from Razorpay (no session). Mounted with express.raw so the signature
 * can be checked against the exact bytes. Answers fast; a non-2xx makes Razorpay retry.
 */
export async function paymentWebhookController(req, res) {
  await handleWebhook({
    rawBody: req.body,
    signature: req.get('X-Razorpay-Signature'),
    eventId: req.get('X-Razorpay-Event-Id'),
  });
  res.status(200).json({ success: true });
}
