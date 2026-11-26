import multer from 'multer';
import { env } from '../config/env.js';
import { LIMITS } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

const upload = multer({
  storage: multer.memoryStorage(), // buffers go straight to sharp; nothing touches disk unprocessed
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: LIMITS.MAX_IMAGES },
  fileFilter(_req, file, cb) {
    if (ACCEPTED_IMAGE_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(ApiError.badRequest(`"${file.originalname}" is not a supported image type`));
  },
});

/** multipart field "images" (1–6 files) */
export const uploadArtworkImages = upload.array('images', LIMITS.MAX_IMAGES);

/** multipart field "image" (1 file) */
export const uploadSingleImage = upload.single('image');
