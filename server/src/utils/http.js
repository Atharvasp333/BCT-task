import { ZodError } from 'zod';
import { AppError } from './errors.js';

export const ok = (data) => ({ ok: true, data });

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong';
  let details;

  if (err instanceof AppError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'BAD_REQUEST';
    message = 'Invalid request';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err.name === 'MulterError') {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    status = tooBig ? 413 : 400;
    code = 'UPLOAD_ERROR';
    message = tooBig ? 'Image must be 5MB or smaller' : err.message;
  } else if (err.status && err.status < 500) {
    status = err.status;
    code = 'BAD_REQUEST';
    message = err.message;
  } else {
    console.error(err);
  }
  res.status(status).json({ ok: false, error: { code, message, details } });
}
