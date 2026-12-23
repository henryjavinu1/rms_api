import { NextFunction, Request, Response } from 'express';
import { fail } from '@/helpers/response.helper';

interface HttpError extends Error {
  statusCode?: number;
}

/**
 * Terminal error handler. Must be registered LAST, strictly after all
 * routes and the 404 handler, so Express recognizes it via its 4-arg
 * signature and routes next(err) calls here instead of letting them
 * fall through silently.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: HttpError,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const status = err.statusCode ?? 400;
  const message = err.message || 'Unexpected error';

  console.error(`[ERROR] ${status} - ${message} - ${req.originalUrl}`);

  res.status(status).json(fail(message, status));
}
