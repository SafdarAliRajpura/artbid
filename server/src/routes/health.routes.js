import { Router } from 'express';
import { env } from '../config/env.js';
import { dbState } from '../config/db.js';
import { resolveClient } from '../utils/clientIp.js';

const router = Router();

router.get('/', (_req, res) => {
  const db = dbState();
  res.status(db === 'connected' ? 200 : 503).json({
    success: db === 'connected',
    data: {
      status: db === 'connected' ? 'ok' : 'degraded',
      service: 'artbid-api',
      env: env.nodeEnv,
      db,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

/**
 * The address the rate limits count this request against, and how it was worked out. Only ever
 * the caller's own address, so it's safe to leave public. Handy for checking a deployment:
 * through the site it should say "vercel", straight to the API "cloudflare".
 */
router.get('/ip', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: resolveClient(req) });
});

export default router;
