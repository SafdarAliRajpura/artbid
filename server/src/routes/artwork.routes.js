import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, optionalAuth, requireArtist } from '../middleware/auth.js';
import { uploadArtworkImages } from '../middleware/upload.js';
import { idParams } from '../validators/common.js';
import { note } from '../controllers/ai.controller.js';
import { listArtworksQuery, createArtworkBody, updateArtworkBody } from '../validators/artwork.schemas.js';
import {
  listArtworks,
  listArtworkMediums,
  getArtwork,
  createArtwork,
  updateArtwork,
  deleteArtwork,
} from '../controllers/artwork.controller.js';

const router = Router();

router.get('/', optionalAuth, validate({ query: listArtworksQuery }), listArtworks);
router.get('/mediums', listArtworkMediums);
router.post(
  '/',
  authenticate,
  requireArtist,
  uploadArtworkImages, // parses multipart → req.files + req.body
  validate({ body: createArtworkBody }),
  createArtwork
);
router.get('/:id', optionalAuth, validate({ params: idParams }), getArtwork);
router.get('/:id/curator-note', validate({ params: idParams }), note);
router.patch('/:id', authenticate, requireArtist, validate({ params: idParams, body: updateArtworkBody }), updateArtwork);
router.delete('/:id', authenticate, requireArtist, validate({ params: idParams }), deleteArtwork);

export default router;
