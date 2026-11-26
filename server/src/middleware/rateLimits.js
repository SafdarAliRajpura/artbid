import rateLimit from 'express-rate-limit';

/** 20 failed attempts per 15 minutes per IP on login/register. Successful requests don't count. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    error: { message: 'Too many attempts. Please wait a few minutes and try again.' },
  },
});

/** 30 bids per minute per signed-in collector. Must run after authenticate. */
export const bidLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `bid:${req.user._id}`,
  message: {
    success: false,
    error: { message: "You're bidding very fast. Please wait a moment and try again." },
  },
});
