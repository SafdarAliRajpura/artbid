import { Router } from 'express';
import { env } from '../config/env.js';
import { dbState } from '../config/db.js';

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

export default router;
