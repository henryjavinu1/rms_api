import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateUnitConversionDto,
  CreateUnitDto,
  GetUnitConversionsFiltersDto,
  GetUnitsFiltersDto,
  UpdateUnitDto,
} from '@/models/inventory/units.dto';
import * as unitsService from '@/services/inventory/units.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01 branch (summary #592): P0001 is a
 * business-rule validation failure here (missing required field,
 * not-found, invalid type, duplicate conversion), mapped to 400 — never
 * 401 (auth-only).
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
    const result = await unitsService.getUnitById(req.params.id);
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
  const dto = req.query as unknown as GetUnitsFiltersDto;
  try {
    const result = await unitsService.getUnitsFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateUnitDto;
  try {
    const result = await unitsService.createUnit(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateUnitDto;
  try {
    const result = await unitsService.updateUnit(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await unitsService.deleteUnit(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getConversions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.query as unknown as GetUnitConversionsFiltersDto;
  try {
    const result = await unitsService.getUnitConversions(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function createConversion(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as CreateUnitConversionDto;
  try {
    const result = await unitsService.createUnitConversion(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function removeConversion(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await unitsService.deleteUnitConversion(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
