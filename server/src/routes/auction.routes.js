import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, optionalAuth, requireArtist, requireBidder } from '../middleware/auth.js';
import { bidLimiter } from '../middleware/rateLimits.js';
import { idParams } from '../validators/common.js';
import { listAuctionsQuery, createAuctionBody, placeBidBody, listBidsQuery } from '../validators/auction.schemas.js';
import {
  listAuctions,
  getAuction,
  createAuctionController,
  cancelAuctionController,
} from '../controllers/auction.controller.js';
import { listBids, placeBidController } from '../controllers/bid.controller.js';

const router = Router();

router.get('/', optionalAuth, validate({ query: listAuctionsQuery }), listAuctions);
router.post('/', authenticate, requireArtist, validate({ body: createAuctionBody }), createAuctionController);

// optionalAuth: signed-in viewers learn their own per-auction bidder id
router.get('/:id', optionalAuth, validate({ params: idParams }), getAuction);
router.patch('/:id/cancel', authenticate, requireArtist, validate({ params: idParams }), cancelAuctionController);

router.get('/:id/bids', optionalAuth, validate({ params: idParams, query: listBidsQuery }), listBids);
router.post(
  '/:id/bids',
  authenticate,
  requireBidder,
  bidLimiter,
  validate({ params: idParams, body: placeBidBody }),
  placeBidController
);

export default router;
