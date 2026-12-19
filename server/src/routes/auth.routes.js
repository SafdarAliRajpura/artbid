import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, guestWithoutSession, optionalAuth } from '../middleware/auth.js';
import { authLimiter, loginAccountLimiter, registerLimiter } from '../middleware/rateLimits.js';
import { registerBody, loginBody, changePasswordBody } from '../validators/auth.schemas.js';
import { register, login, logout, me, socketToken, changePassword } from '../controllers/auth.controller.js';

const router = Router();

router.post('/register', registerLimiter, authLimiter, validate({ body: registerBody }), register);
router.post('/login', authLimiter, loginAccountLimiter, validate({ body: loginBody }), login);
router.post('/logout', logout);
router.get('/me', guestWithoutSession, authenticate, me);
router.post('/password', authLimiter, authenticate, validate({ body: changePasswordBody }), changePassword);
router.get('/socket-token', optionalAuth, socketToken);

export default router;
