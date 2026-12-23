import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateCategoryDto,
  GetCategoriesFiltersDto,
  GetCategoryTreeFiltersDto,
  UpdateCategoryDto,
} from '@/models/inventory/categories.dto';
import * as categoriesService from '@/services/inventory/categories.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01 branch (summary #592) / PR-02 units
 * (summary #593): P0001 is a business-rule validation failure here (missing
 * required field, not-found, invalid parent, has subcategories/products),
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

export async function getTree(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetCategoryTreeFiltersDto;
  try {
    const result = await categoriesService.getCategoryTree(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getLeaves(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await categoriesService.getLeafCategories();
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
  const dto = req.query as unknown as GetCategoriesFiltersDto;
  try {
    const result = await categoriesService.getCategoriesFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateCategoryDto;
  try {
    const result = await categoriesService.createCategory(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateCategoryDto;
  try {
    const result = await categoriesService.updateCategory(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await categoriesService.deleteCategory(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
