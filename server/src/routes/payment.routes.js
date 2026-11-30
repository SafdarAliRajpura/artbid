import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, requireBidder } from '../middleware/auth.js';
import { paymentLimiter } from '../middleware/rateLimits.js';
import { idParams } from '../validators/common.js';
import { createOrderBody, verifyPaymentBody } from '../validators/payment.schemas.js';
import {
  createOrderController,
  getAuctionPaymentController,
  verifyPaymentController,
} from '../controllers/payment.controller.js';

// The webhook is not here: app.js mounts it before the JSON body parser (it needs the raw body).
const router = Router();

router.post('/orders', authenticate, requireBidder, paymentLimiter, validate({ body: createOrderBody }), createOrderController);
router.post('/verify', authenticate, requireBidder, paymentLimiter, validate({ body: verifyPaymentBody }), verifyPaymentController);
router.get('/auctions/:id', authenticate, validate({ params: idParams }), getAuctionPaymentController);

export default router;
