import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateWarehouseTypeDto,
  GetWarehouseTypesFiltersDto,
  UpdateWarehouseTypeDto,
} from '@/models/inventory/warehouseTypes.dto';
import * as warehouseTypesService from '@/services/inventory/warehouseTypes.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..07: P0001 is a business-rule validation
 * failure here (missing required field, warehouse type not found), mapped
 * to 400 — never 401 (auth-only).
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
  const dto = req.query as unknown as GetWarehouseTypesFiltersDto;
  try {
    const result = await warehouseTypesService.getWarehouseTypes(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateWarehouseTypeDto;
  try {
    const result = await warehouseTypesService.createWarehouseType(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateWarehouseTypeDto;
  try {
    const result = await warehouseTypesService.updateWarehouseType(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await warehouseTypesService.deleteWarehouseType(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
