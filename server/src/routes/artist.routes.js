import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, optionalAuth, requireArtist } from '../middleware/auth.js';
import { uploadSingleImage } from '../middleware/upload.js';
import { slugParams } from '../validators/common.js';
import { listArtistsQuery, updateProfileBody } from '../validators/artist.schemas.js';
import { listArtworksQuery } from '../validators/artwork.schemas.js';
import { earningsQuery } from '../validators/dashboard.schemas.js';
import {
  listArtists,
  getArtist,
  listArtistArtworks,
  getMyProfile,
  getMyDashboard,
  getMyEarnings,
  getMyInsights,
  updateMyProfile,
  uploadProfileImage,
} from '../controllers/artist.controller.js';

const router = Router();

router.get('/', validate({ query: listArtistsQuery }), listArtists);

// "/me" routes must come before "/:slug"
router.get('/me', authenticate, requireArtist, getMyProfile);
router.get('/me/dashboard', authenticate, requireArtist, getMyDashboard);
router.get('/me/earnings', authenticate, requireArtist, validate({ query: earningsQuery }), getMyEarnings);
router.get('/me/insights', authenticate, requireArtist, getMyInsights);
router.patch('/me', authenticate, requireArtist, validate({ body: updateProfileBody }), updateMyProfile);
router.put('/me/avatar', authenticate, requireArtist, uploadSingleImage, uploadProfileImage('avatar'));
router.put('/me/cover', authenticate, requireArtist, uploadSingleImage, uploadProfileImage('cover'));

router.get('/:slug', validate({ params: slugParams }), getArtist);
router.get('/:slug/artworks', optionalAuth, validate({ params: slugParams, query: listArtworksQuery }), listArtistArtworks);

export default router;
