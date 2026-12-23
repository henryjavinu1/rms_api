import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { CreateCashClosureDto, VoidCashClosureDto } from '@/models/cashRegisters/cashClosures.dto';
import * as cashClosuresService from '@/services/cashRegisters/cashClosures.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention reused across config/inventory/customers/
 * operation/PR1-PR2 of cash-registers: P0001 is a business-rule
 * validation failure here (invalid cash counted amount, session does not
 * exist, closure does not exist or already voided, missing void reason),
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

/**
 * `p_closed_by` is taken from `req.auth.idUser` (NOT from the body) —
 * "who is closing this session right now", same self-identity convention
 * established for `p_id_user` on `open` (PR 2). The SQL param has no
 * DEFAULT (required, NOT NULL).
 */
export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateCashClosureDto;
  try {
    const closedBy = req.auth!.idUser;
    const idCashClosure = await cashClosuresService.createCashClosure(dto, closedBy);
    res.json(ok({ id_cash_closure: idCashClosure }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function voidClosure(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as VoidCashClosureDto;
  try {
    const message = await cashClosuresService.voidCashClosure(req.params.id, dto.reason);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}
