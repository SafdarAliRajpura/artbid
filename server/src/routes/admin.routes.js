import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { paymentLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import * as s from '../validators/admin.schemas.js';
import * as c from '../controllers/admin.controller.js';

const router = Router();

// Every admin route: a signed-in, active admin. Nothing below runs for anyone else.
router.use(authenticate, requireAdmin);

router.get('/overview', validate({ query: s.overviewQuery }), c.overview);
router.get('/activity', validate({ query: s.activityQuery }), c.activity);
router.get('/live', c.liveFloor);

router.get('/auctions', validate({ query: s.auctionsQuery }), c.listAuctions);
router.post('/auctions/:id/cancel', validate({ params: idParams, body: s.cancelBody }), c.cancelAuction);

router.get('/users', validate({ query: s.usersQuery }), c.listUsers);
router.patch('/users/:id', validate({ params: idParams, body: s.userActiveBody }), c.setUserActive);

router.get('/artworks', validate({ query: s.artworksQuery }), c.listArtworks);
router.patch('/artworks/:id', validate({ params: idParams, body: s.artworkHiddenBody }), c.setArtworkHidden);

router.get('/payments', validate({ query: s.paymentsQuery }), c.listPayments);
router.post('/payments/:id/refund', paymentLimiter, validate({ params: idParams, body: s.refundBody }), c.refundPayment);

router.get('/messages', validate({ query: s.messagesQuery }), c.listMessages);
router.patch('/messages/:id', validate({ params: idParams, body: s.messageHandledBody }), c.setMessageHandled);

router.get('/log', validate({ query: s.pageQuery }), c.listActions);

export default router;
