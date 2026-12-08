import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, requireArtist } from '../middleware/auth.js';
import { uploadSingleImage } from '../middleware/upload.js';
import { aiDraftLimiter, aiSearchLimiter } from '../middleware/rateLimits.js';
import { priceGuideQuery, searchBody } from '../validators/ai.schemas.js';
import { draft, guide, search } from '../controllers/ai.controller.js';

const router = Router();

router.post('/draft', authenticate, requireArtist, aiDraftLimiter, uploadSingleImage, draft);
router.get('/price-guide', authenticate, requireArtist, validate({ query: priceGuideQuery }), guide);
router.post('/search', aiSearchLimiter, validate({ body: searchBody }), search);

export default router;
