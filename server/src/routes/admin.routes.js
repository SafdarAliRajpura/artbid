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
router.get('/search', validate({ query: s.searchQuery }), c.search);
router.get('/health', c.health);
router.get('/constellation', validate({ query: s.constellationQuery }), c.constellation);
router.get('/bid-heatmap', validate({ query: s.heatmapQuery }), c.bidHeatmap);
router.get('/auction-clock', c.auctionClock);
router.get('/money-flow', validate({ query: s.flowQuery }), c.moneyFlow);
router.get('/export/:kind', validate({ params: s.exportParams, query: s.exportQuery }), c.exportList);

router.get('/site', c.getSite);
router.put('/site/curation', validate({ body: s.curationBody }), c.updateCuration);
router.put('/site/announcement', validate({ body: s.announcementBody }), c.postAnnouncement);
router.delete('/site/announcement', c.removeAnnouncement);

router.patch('/artists/:id', validate({ params: idParams, body: s.verifyBody }), c.setArtistVerified);

router.get('/auctions', validate({ query: s.auctionsQuery }), c.listAuctions);
router.post('/auctions/remind-overdue', c.remindOverdue);
router.get('/auctions/:id', validate({ params: idParams }), c.auctionDetail);
router.post('/auctions/:id/cancel', validate({ params: idParams, body: s.cancelBody }), c.cancelAuction);
router.post('/auctions/:id/remind', validate({ params: idParams }), c.remindAuction);
router.post('/auctions/:id/runner-up', validate({ params: idParams, body: s.runnerUpBody }), c.passToRunnerUp);

router.get('/users', validate({ query: s.usersQuery }), c.listUsers);
router.get('/users/:id', validate({ params: idParams }), c.userDetail);
router.patch('/users/:id', validate({ params: idParams, body: s.userActiveBody }), c.setUserActive);

router.get('/artworks', validate({ query: s.artworksQuery }), c.listArtworks);
router.patch('/artworks/:id', validate({ params: idParams, body: s.artworkHiddenBody }), c.setArtworkHidden);

router.get('/payments', validate({ query: s.paymentsQuery }), c.listPayments);
router.get('/payments/:id', validate({ params: idParams }), c.paymentDetail);
router.post('/payments/:id/refund', paymentLimiter, validate({ params: idParams, body: s.refundBody }), c.refundPayment);

router.get('/messages', validate({ query: s.messagesQuery }), c.listMessages);
router.patch('/messages/:id', validate({ params: idParams, body: s.messageHandledBody }), c.setMessageHandled);

router.get('/log', validate({ query: s.pageQuery }), c.listActions);

export default router;
