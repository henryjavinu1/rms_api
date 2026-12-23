import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { AnnulCashMovementDto, CreateCashMovementDto, GetCashMovementsFiltersDto } from '@/models/cashRegisters/cashMovements.dto';
import * as cashMovementsService from '@/services/cashRegisters/cashMovements.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention reused across config/inventory/customers/
 * operation/PR1-PR2 of cash-registers: P0001 is a business-rule
 * validation failure here (invalid type/amount/description, invalid
 * expense_origin, cash register session not open for a CAJA movement,
 * movement does not exist or already annulled, missing annulment
 * reason), mapped to 400 — never 401 (auth-only).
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
  const dto = req.query as unknown as GetCashMovementsFiltersDto;
  try {
    const result = await cashMovementsService.getCashMovementsFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_id_user` is taken from `req.auth.idUser` (NOT from the body) — "who
 * is registering this movement right now", same self-identity convention
 * established for `p_closed_by` on `cashClosures.create`. The SQL param
 * has no DEFAULT (required, NOT NULL), and is the first positional
 * parameter of `ps_create_cash_movement`.
 */
export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateCashMovementDto;
  try {
    const idUser = req.auth!.idUser;
    const idCashMovements = await cashMovementsService.createCashMovement(dto, idUser);
    res.json(ok({ id_cash_movements: idCashMovements }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function annul(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as AnnulCashMovementDto;
  try {
    const message = await cashMovementsService.annulCashMovement(req.params.id, dto.reason);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}
