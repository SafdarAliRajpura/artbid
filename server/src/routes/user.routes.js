import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, requireBidder } from '../middleware/auth.js';
import { updateMeBody } from '../validators/auth.schemas.js';
import { myBidsQuery } from '../validators/auction.schemas.js';
import { updateMe, listMyBids, myBidsSummary } from '../controllers/user.controller.js';

const router = Router();

router.patch('/me', authenticate, validate({ body: updateMeBody }), updateMe);
router.get('/me/bids', authenticate, requireBidder, validate({ query: myBidsQuery }), listMyBids);
router.get('/me/bids/summary', authenticate, requireBidder, myBidsSummary);

export default router;
