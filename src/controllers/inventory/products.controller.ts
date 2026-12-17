import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateProductDto,
  GetProductsFiltersDto,
  SetProductAvailabilityDto,
  ToggleProductStatusDto,
  UpdateProductDto,
} from '@/models/inventory/products.dto';
import * as productsService from '@/services/inventory/products.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01 branch (#592) / PR-02 units (#593) / PR-03
 * categories (#594): P0001 is a business-rule validation failure here
 * (missing required field, invalid product_type, not-found, invalid
 * category, PLATILLO missing station/cost_source, missing price/cost for
 * non-service, duplicate product_code/barcode), mapped to 400 — never 401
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

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await productsService.getProductByIdFull(req.params.id);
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
  const dto = req.query as unknown as GetProductsFiltersDto;
  try {
    const result = await productsService.getProductsFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateProductDto;
  try {
    const result = await productsService.createProduct(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateProductDto;
  try {
    const result = await productsService.updateProduct(req.params.id, dto);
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
  const dto = req.body as ToggleProductStatusDto;
  try {
    const result = await productsService.toggleProductStatus(req.params.id, dto.isActive);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function setAvailability(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as SetProductAvailabilityDto;
  try {
    const result = await productsService.setProductAvailability(req.params.id, dto.isAvailable);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await productsService.deleteProduct(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
