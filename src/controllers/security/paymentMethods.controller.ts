import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreatePaymentMethodDto,
  GetPaymentMethodsFiltersDto,
  UpdatePaymentMethodDto,
} from '@/models/security/paymentMethods.dto';
import * as paymentMethodsService from '@/services/security/paymentMethods.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention as roles/employees/users controllers: P0001 is a
 * business-rule validation failure here (duplicate name, not-found),
 * mapped to 400 — never 401 (auth-only).
 */
const BUSINESS_RULE_ERROR_CODE = 'P0001';

function handleError(err: unknown, res: Response, next: NextFunction): void {
  const pgError = err as PgError;
  if (pgError.code === BUSINESS_RULE_ERROR_CODE) {
    res.status(400).json(fail(pgError.message || 'Solicitud inválida.', 400));
    return;
  }
  next(err);
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await paymentMethodsService.getPaymentMethodById(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetPaymentMethodsFiltersDto;
  try {
    const result = await paymentMethodsService.getPaymentMethods(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreatePaymentMethodDto;
  try {
    const result = await paymentMethodsService.createPaymentMethod(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdatePaymentMethodDto;
  try {
    const result = await paymentMethodsService.updatePaymentMethod(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await paymentMethodsService.deletePaymentMethod(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
