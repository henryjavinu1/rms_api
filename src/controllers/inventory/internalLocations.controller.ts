import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateInternalLocationDto,
  GetInternalLocationsFiltersDto,
  UpdateInternalLocationDto,
} from '@/models/inventory/internalLocations.dto';
import * as internalLocationsService from '@/services/inventory/internalLocations.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..07: P0001 is a business-rule validation
 * failure here (warehouse not found, location not found, attempt to
 * delete the default-holding location), mapped to 400 — never 401
 * (auth-only).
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

export async function getFilters(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetInternalLocationsFiltersDto;
  try {
    const result = await internalLocationsService.getInternalLocations(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateInternalLocationDto;
  try {
    const result = await internalLocationsService.createInternalLocation(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateInternalLocationDto;
  try {
    const result = await internalLocationsService.updateInternalLocation(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await internalLocationsService.deleteInternalLocation(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
