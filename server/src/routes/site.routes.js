import { Router } from 'express';
import { ok } from '../utils/respond.js';
import { publicSite } from '../services/site.service.js';

const router = Router();

/** GET /api/site — the announcement banner and the homepage's curated picks (public). */
router.get('/', async (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=30');
  ok(res, await publicSite());
});

export default router;
