import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, requireBidder, requireRole } from '../middleware/auth.js';
import { uploadSingleImage } from '../middleware/upload.js';
import { ROLES } from '../config/constants.js';
import { updateMeBody } from '../validators/auth.schemas.js';
import { myBidsQuery } from '../validators/auction.schemas.js';
import { purchasesQuery } from '../validators/dashboard.schemas.js';
import {
  updateMe,
  listMyBids,
  myBidsSummary,
  myDashboard,
  myPurchases,
  uploadMyAvatar,
  removeMyAvatar,
} from '../controllers/user.controller.js';

const router = Router();

router.patch('/me', authenticate, validate({ body: updateMeBody }), updateMe);
router.get('/me/bids', authenticate, requireBidder, validate({ query: myBidsQuery }), listMyBids);
router.get('/me/bids/summary', authenticate, requireBidder, myBidsSummary);
router.get('/me/dashboard', authenticate, requireBidder, myDashboard);
router.get('/me/purchases', authenticate, requireBidder, validate({ query: purchasesQuery }), myPurchases);
// artists change their picture on their profile (it keeps the account's in step)
const ownPicture = requireRole(ROLES.BIDDER, ROLES.ADMIN);
router.put('/me/avatar', authenticate, ownPicture, uploadSingleImage, uploadMyAvatar);
router.delete('/me/avatar', authenticate, ownPicture, removeMyAvatar);

export default router;
