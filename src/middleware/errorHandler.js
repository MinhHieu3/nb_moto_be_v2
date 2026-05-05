import { ZodError } from 'zod';
import { HttpError } from '../utils/httpErrors.js';
import { fail } from '../utils/apiResponse.js';
import { logger } from '../utils/logger.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return fail(res, 400, 'VALIDATION_ERROR', 'Invalid input', err.flatten().fieldErrors);
  }
  if (err instanceof HttpError) {
    return fail(res, err.status, err.code, err.message, err.details);
  }
  logger.error({ err, path: req.path }, 'Unhandled error');
  return fail(res, 500, 'INTERNAL_ERROR', 'Internal server error');
}
