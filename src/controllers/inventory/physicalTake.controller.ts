import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  ClosePhysicalTakeDto,
  CreatePhysicalTakeDto,
  RegisterPhysicalCountDto,
} from '@/models/inventory/physicalTake.dto';
import * as physicalTakeService from '@/services/inventory/physicalTake.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..09: P0001 is a business-rule validation
 * failure here (warehouse not found, physical take not found/already
 * closed, empty details), mapped to 400 — never 401 (auth-only).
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

/**
 * `idUser` is taken from `req.auth.idUser` (NOT from the body) — same
 * "who did this" self-identity convention already established for
 * `stock.controller.ts#postMovement`. `ps_create_physical_take`'s
 * `p_id_user` records who opened the physical take; the authenticated
 * caller IS that user, there is no legitimate case for creating one "as"
 * someone else via this endpoint.
 */
export async function createPhysicalTake(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as CreatePhysicalTakeDto;
  try {
    const idUser = req.auth!.idUser;
    const id = await physicalTakeService.createPhysicalTake(dto, idUser);
    res.json(ok({ idPhysicalTake: id }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getPhysicalTakeProducts(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await physicalTakeService.getPhysicalTakeProducts(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `idUser` is taken from `req.auth.idUser` (NOT from the body) — same
 * rationale as `createPhysicalTake` above; `ps_register_physical_count`'s
 * `p_id_user` is persisted on each `inventory_counts` row as who performed
 * that count, so it must reflect the authenticated caller.
 */
export async function registerCount(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as RegisterPhysicalCountDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await physicalTakeService.registerPhysicalCount(
      req.params.id,
      dto.details,
      idUser,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `idUser` is taken from `req.auth.idUser` (NOT from the body) — same
 * rationale as `createPhysicalTake` above; `ps_close_physical_take`'s
 * `p_id_user` is persisted as `id_closer`, so it must reflect who actually
 * closed the physical take, not an arbitrary client-supplied value.
 */
export async function closePhysicalTake(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as ClosePhysicalTakeDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await physicalTakeService.closePhysicalTake(
      req.params.id,
      idUser,
      dto.closingObservations,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
