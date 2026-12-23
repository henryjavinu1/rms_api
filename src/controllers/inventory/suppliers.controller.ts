import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateSupplierDto,
  GetSuppliersFiltersDto,
  ToggleSupplierStatusDto,
  UpdateSupplierDto,
} from '@/models/inventory/suppliers.dto';
import * as suppliersService from '@/services/inventory/suppliers.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in every inventory PR since PR-01 (summary #592):
 * P0001 is a business-rule validation failure here (missing required
 * field, not-found, duplicate tax identifier, has purchase orders), mapped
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

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await suppliersService.getSupplierByIdFull(req.params.id);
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
  const dto = req.query as unknown as GetSuppliersFiltersDto;
  try {
    const result = await suppliersService.getSuppliersFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateSupplierDto;
  try {
    const result = await suppliersService.createSupplier(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateSupplierDto;
  try {
    const result = await suppliersService.updateSupplier(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function toggleStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as ToggleSupplierStatusDto;
  try {
    const result = await suppliersService.toggleSupplierStatus(req.params.id, dto.isActive);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await suppliersService.deleteSupplier(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
