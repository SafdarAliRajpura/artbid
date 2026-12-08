import mongoose from 'mongoose';
import multer from 'multer';
import { env } from '../config/env.js';
import { LIMITS } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: `Each image must be ${env.maxUploadMb} MB or smaller`,
  LIMIT_FILE_COUNT: `You can upload up to ${LIMITS.MAX_IMAGES} images`,
  LIMIT_UNEXPECTED_FILE: `Too many files (max ${LIMITS.MAX_IMAGES}) or an unexpected file field`,
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.statusCode || err.status || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err?.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'Field';
    message = `${field} already exists`;
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = MULTER_MESSAGES[err.code] ?? err.message;
    details = [{ field: 'images', in: 'body', message }];
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON in request body';
  }

  if (status >= 500) console.error('✖ Unhandled error:', err);

  // messages we wrote ourselves (ApiError) are meant for people; anything else stays hidden
  const hideInternals = status >= 500 && env.isProd && !(err instanceof ApiError);

  res.status(status).json({
    success: false,
    error: {
      message: hideInternals ? 'Internal server error' : message,
      ...(details && { details }),
      ...(!env.isProd && status >= 500 && { stack: err.stack }),
    },
  });
}
