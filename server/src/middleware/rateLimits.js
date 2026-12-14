import rateLimit from 'express-rate-limit';
import { clientIp } from '../utils/clientIp.js';

/** 20 failed attempts per 15 minutes per IP on login/register. Successful requests don't count. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: clientIp,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    error: { message: 'Too many attempts. Please wait a few minutes and try again.' },
  },
});

const normaliseEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

/**
 * Failed logins per ACCOUNT (not per IP). IP-based limits can be dodged by rotating or
 * forging client IPs; this caps password guessing against any single account regardless.
 * Successful logins don't count, so the real owner is never locked out by their own success.
 */
export const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `login:${normaliseEmail(req.body?.email) || 'missing'}`,
  message: {
    success: false,
    error: { message: 'Too many failed sign-in attempts for this account. Please wait 15 minutes and try again.' },
  },
});

/**
 * Every registration counts (successful ones included) so one client can't mass-create
 * accounts, e.g. fake bidders to push up an artist's own lots. Kept generous because several
 * people can share one address (a college or office network, a mobile carrier).
 */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: clientIp,
  message: {
    success: false,
    error: { message: 'Too many new accounts from this network. Please try again later.' },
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

/** 5 contact-form messages per hour per network: plenty for people, a wall for spam scripts. */
export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  skipFailedRequests: true, // a form sent back for a typo doesn't use up an attempt
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: clientIp,
  message: {
    success: false,
    error: { message: "You've sent several messages already. Please wait a while before sending another." },
  },
});

/** 20 payment requests (create order / verify) per minute per signed-in user. Must run after authenticate. */
export const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `pay:${req.user._id}`,
  message: {
    success: false,
    error: { message: 'Too many payment attempts. Please wait a moment and try again.' },
  },
});

/** 20 AI drafts per hour per artist: each reads a photo, so they're the dearest AI call. */
export const aiDraftLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `ai-draft:${req.user._id}`,
  message: {
    success: false,
    error: { message: "You've asked the AI for a lot of drafts this hour. Please try again a little later." },
  },
});

/** 20 questions about artworks per 15 minutes per network. */
export const aiAskLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: clientIp,
  message: {
    success: false,
    error: { message: "You've asked a lot of questions. Please wait a few minutes and ask again." },
  },
});

/** 60 translations per 15 minutes per network (saved ones are instant, but still counted). */
export const aiTranslateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: clientIp,
  message: {
    success: false,
    error: { message: 'Too many translations at once. Please wait a few minutes.' },
  },
});

/** 30 gallery questions per 15 minutes per network. */
export const aiSearchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: clientIp,
  message: {
    success: false,
    error: { message: "You've asked the gallery a lot of questions. Please wait a few minutes and try again." },
  },
});
