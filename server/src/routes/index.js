import { Router } from 'express';
import { env } from '../config/env.js';
import { authenticate, requireArtist, requireBidder } from '../middleware/auth.js';
import { ok } from '../utils/respond.js';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import artistRoutes from './artist.routes.js';
import artworkRoutes from './artwork.routes.js';
import auctionRoutes from './auction.routes.js';
import notificationRoutes from './notification.routes.js';
import paymentRoutes from './payment.routes.js';
import contactRoutes from './contact.routes.js';
import adminRoutes from './admin.routes.js';
import siteRoutes from './site.routes.js';
import aiRoutes from './ai.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/artists', artistRoutes);
router.use('/artworks', artworkRoutes);
router.use('/auctions', auctionRoutes);
router.use('/notifications', notificationRoutes);
router.use('/payments', paymentRoutes);
router.use('/contact', contactRoutes);
router.use('/admin', adminRoutes);
router.use('/site', siteRoutes);
router.use('/ai', aiRoutes);

// Dev-only endpoints to verify role guards
if (!env.isProd) {
  router.get('/dev/artist-only', authenticate, requireArtist, (req, res) =>
    ok(res, { message: `Hello ${req.user.name}, artist access works.` })
  );
  router.get('/dev/bidder-only', authenticate, requireBidder, (req, res) =>
    ok(res, { message: `Hello ${req.user.name}, collector access works.` })
  );
}

export default router;
