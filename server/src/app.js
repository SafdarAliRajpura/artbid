import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import { env } from './config/env.js';
import { UPLOAD_DIR } from './config/paths.js';
import apiRouter from './routes/index.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { ApiError } from './utils/ApiError.js';
import { paymentWebhookController } from './controllers/payment.controller.js';
import { clientIp } from './utils/clientIp.js';

// In development, any localhost port is fine (Vite moves to 5174, 5175… when 5173 is taken)
const LOCAL_DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/;

export const corsOptions = {
  origin(origin, callback) {
    if (!origin || env.clientUrls.includes(origin)) return callback(null, true);
    if (!env.isProd && LOCAL_DEV_ORIGIN.test(origin)) return callback(null, true);
    // Still rejected before any route runs, but as a clean 403 (not a 500 with a stack trace)
    return callback(ApiError.forbidden('Origin not allowed'));
  },
  credentials: true,
};

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.trustProxy); // req.ip behind Render's proxies; rate limits use clientIp()

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors(corsOptions));
  app.use(compression());

  // Razorpay webhooks: before the JSON parser (the signature covers the raw bytes) and outside the
  // /api rate limit. No session: the HMAC signature is the authentication.
  app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), paymentWebhookController);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  if (env.nodeEnv === 'development') app.use(morgan('dev'));
  if (env.isProd) app.use(morgan('combined'));

  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 500,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: clientIp,
    })
  );

  // Uploaded filenames are unique, so they can be cached for a long time
  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));

  app.use('/api', apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
