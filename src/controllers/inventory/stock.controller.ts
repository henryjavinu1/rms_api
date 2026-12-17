import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateManualMovementDto,
  GetKardexFiltersDto,
  GetKardexTotalsDto,
  PostStockMovementDto,
  VoidManualMovementDto,
} from '@/models/inventory/stock.dto';
import * as stockService from '@/services/inventory/stock.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..08: P0001 is a business-rule validation
 * failure here (product/warehouse not found, invalid direction/type,
 * empty details, blank void reason), mapped to 400 — never 401 (auth-only).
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

export async function getProductStockDetail(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await stockService.getProductStockDetail(req.params.idProduct);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getSummaryCounters(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const idWarehouse = req.query.idWarehouse as string | undefined;
    const result = await stockService.getStockSummaryCounters(idWarehouse);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getKardexFilters(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.query as unknown as GetKardexFiltersDto;
  try {
    const result = await stockService.getKardexFilters(req.params.idProduct, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getKardexTotals(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.query as unknown as GetKardexTotalsDto;
  try {
    const result = await stockService.getKardexTotals(req.params.idProduct, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `idUser` is taken from `req.auth.idUser` (NOT from the body) — same
 * "who did this" self-identity convention already established for
 * `users.controller.ts#getMenuAccessSelf`. `ps_post_stock_movement`'s
 * `p_id_user` records who posted the movement; the authenticated caller IS
 * that user, there is no legitimate case for posting a movement "as"
 * someone else via this endpoint.
 */
export async function postMovement(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as PostStockMovementDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await stockService.postStockMovement(dto, idUser);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `idUser` is taken from `req.auth.idUser` (NOT from the body) — same
 * rationale as `postMovement` above.
 */
export async function createManualMovement(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as CreateManualMovementDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await stockService.createManualMovement(dto, idUser);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `idUser` is taken from `req.auth.idUser` (NOT from the body) — same
 * rationale as `postMovement` above; `ps_void_manual_movement`'s
 * `p_id_user` is only used for the audit-log entry
 * (`security.ps_log_audit`), so it must reflect who actually performed the
 * void, not an arbitrary client-supplied value.
 */
export async function voidManualMovement(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as VoidManualMovementDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await stockService.voidManualMovement(req.params.idMovement, dto.reason, idUser);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
