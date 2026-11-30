import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { optionalAuth } from '../middleware/auth.js';
import { contactLimiter } from '../middleware/rateLimits.js';
import { contactBody } from '../validators/contact.schemas.js';
import { contactController } from '../controllers/contact.controller.js';

const router = Router();

router.post('/', contactLimiter, optionalAuth, validate({ body: contactBody }), contactController);

export default router;
