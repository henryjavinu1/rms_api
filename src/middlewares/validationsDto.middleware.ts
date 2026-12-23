import { NextFunction, Request, RequestHandler, Response } from 'express';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { fail } from '@/helpers/response.helper';

type ClassConstructor<T> = new (...args: unknown[]) => T;

function flattenErrors(errors: ValidationError[]): string[] {
  const messages: string[] = [];
  for (const error of errors) {
    if (error.constraints) {
      messages.push(...Object.values(error.constraints));
    }
    if (error.children && error.children.length > 0) {
      messages.push(...flattenErrors(error.children));
    }
  }
  return messages;
}

/**
 * validateDto(DtoClass) transforms req.body into an instance of DtoClass
 * and validates it with class-validator. On violation responds 400 via
 * fail() with the flattened constraint messages. On success, req.body is
 * replaced with the transformed instance and next() is called.
 */
export function validateDto<T extends object>(
  dtoClass: ClassConstructor<T>,
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const instance = plainToInstance(dtoClass, req.body);
    const errors = await validate(instance, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    if (errors.length > 0) {
      res.status(400).json(fail(flattenErrors(errors).join('; ') || 'Validation failed', 400));
      return;
    }

    req.body = instance;
    next();
  };
}

/**
 * validateQueryDto(DtoClass) transforms req.query into an instance of
 * DtoClass and validates it. Used for GET endpoints with query-string
 * filters (no request body to validate). On violation responds 400 via
 * fail(). On success, req.query is replaced with the transformed
 * instance (Express 4's req.query is a plain writable property, same
 * contract as req.body in validateDto above) and next() is called.
 */
export function validateQueryDto<T extends object>(
  dtoClass: ClassConstructor<T>,
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const instance = plainToInstance(dtoClass, req.query);
    const errors = await validate(instance, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    if (errors.length > 0) {
      res.status(400).json(fail(flattenErrors(errors).join('; ') || 'Validation failed', 400));
      return;
    }

    req.query = instance as unknown as Request['query'];
    next();
  };
}
