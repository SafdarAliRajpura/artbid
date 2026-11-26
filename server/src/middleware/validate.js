import { ApiError } from '../utils/ApiError.js';

/**
 * validate({ params, query, body }) — each a zod schema (all optional).
 * Parsed + coerced values are stored on req.valid (Express 5's req.query is read-only).
 */
export const validate = (schemas) => (req, _res, next) => {
  const valid = {};
  const details = [];

  for (const key of ['params', 'query', 'body']) {
    const schema = schemas[key];
    if (!schema) continue;

    const result = schema.safeParse(req[key] ?? {});
    if (result.success) {
      valid[key] = result.data;
    } else {
      for (const issue of result.error.issues) {
        details.push({
          field: issue.path.length ? issue.path.join('.') : key,
          in: key,
          message: issue.message,
        });
      }
    }
  }

  if (details.length) return next(ApiError.badRequest('Validation failed', details));

  req.valid = valid;
  next();
};
