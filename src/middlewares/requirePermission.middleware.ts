import { NextFunction, Request, RequestHandler, Response } from 'express';
import { fail } from '@/helpers/response.helper';

export function requirePermission(code: string): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth?.permissions?.includes(code)) {
      res.status(403).json(fail('Insufficient permissions', 403));
      return;
    }
    next();
  };
}
