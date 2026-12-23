import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateFiscalAuthorizationDto,
  GetFiscalAuthorizationsFiltersDto,
  UpdateFiscalAuthorizationDto,
} from '@/models/security/fiscalAuthorizations.dto';
import * as fiscalAuthorizationsService from '@/services/security/fiscalAuthorizations.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention as taxRates/paymentMethods/roles/employees/users
 * controllers: P0001 is a business-rule validation failure here (invalid
 * document_type, invalid range/date ordering, not-found), mapped to 400 —
 * never 401 (auth-only).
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
    const result = await fiscalAuthorizationsService.getFiscalAuthorizationById(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getFilters(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.query as unknown as GetFiscalAuthorizationsFiltersDto;
  try {
    const result = await fiscalAuthorizationsService.getFiscalAuthorizationsFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateFiscalAuthorizationDto;
  try {
    const result = await fiscalAuthorizationsService.createFiscalAuthorization(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateFiscalAuthorizationDto;
  try {
    const result = await fiscalAuthorizationsService.updateFiscalAuthorization(
      req.params.id,
      dto,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await fiscalAuthorizationsService.deleteFiscalAuthorization(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
