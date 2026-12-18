import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { CreateAreaDto, GetAreasFiltersDto, UpdateAreaDto } from '@/models/operation/areas.dto';
import * as areasService from '@/services/operation/areas.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reused across config/inventory/customers: P0001 is a
 * business-rule validation failure here (missing name, branch not found,
 * area still has tables assigned on delete), mapped to 400 — never 401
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

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetAreasFiltersDto;
  try {
    const result = await areasService.getAreas(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateAreaDto;
  try {
    const idArea = await areasService.createArea(dto);
    res.json(ok({ id_area: idArea }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateAreaDto;
  try {
    const idArea = await areasService.updateArea(req.params.id, dto);
    res.json(ok({ id_area: idArea }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const message = await areasService.deleteArea(req.params.id);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}
