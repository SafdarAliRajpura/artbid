import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimits.js';
import { registerBody, loginBody } from '../validators/auth.schemas.js';
import { register, login, logout, me, socketToken } from '../controllers/auth.controller.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerBody }), register);
router.post('/login', authLimiter, validate({ body: loginBody }), login);
router.post('/logout', logout);
router.get('/me', authenticate, me);
router.get('/socket-token', optionalAuth, socketToken);

export default router;
