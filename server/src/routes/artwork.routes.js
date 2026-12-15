import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate, optionalAuth, requireArtist } from '../middleware/auth.js';
import { uploadArtworkImages, uploadSingleImage } from '../middleware/upload.js';
import { idParams } from '../validators/common.js';
import { ask, note, translate } from '../controllers/ai.controller.js';
import { aiAskLimiter, aiTranslateLimiter } from '../middleware/rateLimits.js';
import { askBody, translationQuery } from '../validators/ai.schemas.js';
import {
  listArtworksQuery,
  createArtworkBody,
  updateArtworkBody,
  processStageBody,
  processStageParams,
  processOrderBody,
  colourMatchQuery,
} from '../validators/artwork.schemas.js';
import {
  listArtworks,
  listArtworkMediums,
  listByColour,
  getArtwork,
  createArtwork,
  updateArtwork,
  deleteArtwork,
  addProcessStage,
  updateProcessStage,
  reorderProcess,
  removeProcessStage,
} from '../controllers/artwork.controller.js';

const router = Router();

router.get('/', optionalAuth, validate({ query: listArtworksQuery }), listArtworks);
router.get('/mediums', listArtworkMediums);
router.get('/by-colour', validate({ query: colourMatchQuery }), listByColour);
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
router.post('/:id/ask', aiAskLimiter, validate({ params: idParams, body: askBody }), ask);
router.get('/:id/translation', aiTranslateLimiter, validate({ params: idParams, query: translationQuery }), translate);
router.patch('/:id', authenticate, requireArtist, validate({ params: idParams, body: updateArtworkBody }), updateArtwork);
router.delete('/:id', authenticate, requireArtist, validate({ params: idParams }), deleteArtwork);

// Process stages: how the piece came together, shown before the finished work
router.post(
  '/:id/process',
  authenticate,
  requireArtist,
  uploadSingleImage, // multipart "image" + label/note
  validate({ params: idParams, body: processStageBody }),
  addProcessStage
);
router.put('/:id/process/order', authenticate, requireArtist, validate({ params: idParams, body: processOrderBody }), reorderProcess);
router.patch(
  '/:id/process/:stageId',
  authenticate,
  requireArtist,
  validate({ params: processStageParams, body: processStageBody }),
  updateProcessStage
);
router.delete('/:id/process/:stageId', authenticate, requireArtist, validate({ params: processStageParams }), removeProcessStage);

export default router;
