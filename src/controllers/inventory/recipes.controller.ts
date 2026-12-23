import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { UpsertRecipeDto } from '@/models/inventory/recipes.dto';
import * as recipesService from '@/services/inventory/recipes.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..05: P0001 is a business-rule validation
 * failure here (product not found / not PLATILLO, ingredient not found /
 * not INSUMO, missing unit conversion for cost calculation) — mapped to
 * 400, never 401 (auth-only). `recipes.service.ts#clientValidationError`
 * also throws P0001-coded errors for `items` shape failures caught before
 * reaching Postgres, so this same handler covers both.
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

export async function getByProduct(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await recipesService.getRecipeByProduct(req.params.idProduct);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getCost(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await recipesService.calculateRecipeCost(req.params.idRecipe);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function upsert(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpsertRecipeDto;
  try {
    const result = await recipesService.upsertRecipe(req.params.idProduct, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function recalculateCosts(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await recipesService.recalculateRecipeCosts();
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getUsage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await recipesService.getRecipeUsage(req.params.idIngredient);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
