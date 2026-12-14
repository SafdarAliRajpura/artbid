import 'dotenv/config';
import { durationToMs } from '../utils/duration.js';

const fail = (message) => {
  console.error(`✖ ${message}`);
  process.exit(1);
};

const REQUIRED = ['MONGODB_URI', 'JWT_SECRET'];
const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length) {
  fail(`Missing required environment variables: ${missing.join(', ')}\n  Copy server/.env.example to server/.env and fill them in.`);
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d';
try {
  durationToMs(jwtExpiresIn);
} catch (err) {
  fail(`JWT_EXPIRES_IN: ${err.message}`);
}

if (process.env.JWT_SECRET.length < 32) {
  if (isProd) fail('JWT_SECRET must be at least 32 characters in production');
  console.warn('⚠ JWT_SECRET is shorter than 32 characters. Fine for local dev, not for production.');
}

const cookieSameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
if (!['lax', 'strict', 'none'].includes(cookieSameSite)) fail('COOKIE_SAME_SITE must be lax, strict or none');

const cookieSecure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd;
if (cookieSameSite === 'none' && !cookieSecure) fail('COOKIE_SAME_SITE=none requires COOKIE_SECURE=true');

const storageDriver = (process.env.STORAGE_DRIVER || 'local').toLowerCase();
if (!['local', 'cloudinary'].includes(storageDriver)) fail('STORAGE_DRIVER must be local or cloudinary');
if (storageDriver === 'cloudinary' && !process.env.CLOUDINARY_URL) {
  fail('STORAGE_DRIVER=cloudinary requires CLOUDINARY_URL');
}

const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

const rawTrustProxy = process.env.TRUST_PROXY;
const trustProxy =
  rawTrustProxy === undefined || rawTrustProxy === ''
    ? 1
    : Number.isNaN(Number(rawTrustProxy))
      ? rawTrustProxy
      : Number(rawTrustProxy);

export const env = Object.freeze({
  nodeEnv,
  isProd,
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  clientUrls,
  appUrl: clientUrls[0],
  trustProxy,
  // Shared with Vercel (client/vercel.json): proves a request came through the site's /api rewrite,
  // so rate limits can tell visitors apart. See utils/clientIp.js.
  proxySecret: (process.env.PROXY_SECRET || '').trim(),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn,
  cookieName: 'artbid_token',
  cookieSameSite,
  cookieSecure,
  storageDriver,
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 10,
  antiSnipeSeconds: Math.max(0, Number(process.env.ANTI_SNIPE_SECONDS ?? 60) || 0),
  auctionTickMs: Math.max(1000, Number(process.env.AUCTION_TICK_MS) || 5000),
  smtpUrl: process.env.SMTP_URL || '',
  // Razorpay (payments for won auctions). Without keys the payment endpoints answer 503.
  razorpay: Object.freeze({
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  }),
  paymentWindowHours: Math.max(1, Number(process.env.PAYMENT_WINDOW_HOURS) || 48),
  // a winner who hasn't paid gets one automatic reminder this many hours after winning (0 = off)
  paymentReminderHours: Math.max(0, Number(process.env.PAYMENT_REMINDER_HOURS ?? 24)),
  mailFrom: process.env.MAIL_FROM || 'ArtBid <no-reply@artbid.test>',
  // Where contact-form messages are delivered (your own inbox). Without it they're only saved.
  contactInbox: (process.env.CONTACT_INBOX || '').trim(),
  // Google Gemini (the AI curator and Ask the gallery). Without a key those features are switched off.
  ai: Object.freeze({
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.AI_MODEL || 'gemini-3.5-flash-lite',
    // Google refuses Gemini calls from some data centres; then they go through the Vercel relay
    // (client/api/gemini-relay.js), e.g. https://artbid-tau.vercel.app/api/gemini
    relayUrl: (process.env.AI_RELAY_URL || '').replace(/\/$/, ''),
    relaySecret: process.env.AI_RELAY_SECRET || '',
  }),
});
