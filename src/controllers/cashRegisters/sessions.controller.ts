import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CloseCashRegisterSessionDto,
  ForceCloseSessionDto,
  GetSessionsFiltersDto,
  OpenCashRegisterSessionDto,
} from '@/models/cashRegisters/sessions.dto';
import * as sessionsService from '@/services/cashRegisters/sessions.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reused across config/inventory/customers/operation/PR1 of
 * cash-registers: P0001 is a business-rule validation failure here
 * (missing/invalid opening or closing amount, cash register not active,
 * user not assigned to the cash register, cash register already has an
 * open session, session not found or already closed, pending orders
 * before close, arqueo required before close, missing force-close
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

export async function getActiveSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await sessionsService.getActiveSession(req.params.idCashRegister);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetSessionsFiltersDto;
  try {
    const result = await sessionsService.getSessionsFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_id_user` is taken from `req.auth.idUser` (NOT from the body) — "who
 * is opening this session right now", same self-identity convention
 * already established for `ps_assign_cash_register_user` (PR 1). The SQL
 * param has no DEFAULT (required, NOT NULL). `dto.idCashRegister` travels
 * via the body since `POST /sessions` has no `:id` route param.
 */
export async function open(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as OpenCashRegisterSessionDto;
  try {
    const idUser = req.auth!.idUser;
    const idCashRegisterSession = await sessionsService.openCashRegisterSession(dto, idUser);
    res.json(ok({ id_cash_register_session: idCashRegisterSession }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getExpectedAmount(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await sessionsService.getExpectedAmountSession(req.params.id);
    res.json(ok({ expected_amount: result }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getPendingBeforeClose(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await sessionsService.getPendingBeforeClose(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function close(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CloseCashRegisterSessionDto;
  try {
    const message = await sessionsService.closeCashRegisterSession(req.params.id, dto);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_admin_user` is taken from `req.auth.idUser` (NOT from the body) —
 * the administrator forcing this close right now, logged as the acting
 * actor via `security.ps_log_audit` inside `ps_force_close_session`. The
 * SQL param has no DEFAULT (required, NOT NULL), same self-identity
 * convention as `open` above.
 */
export async function forceClose(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as ForceCloseSessionDto;
  try {
    const adminUser = req.auth!.idUser;
    const message = await sessionsService.forceCloseSession(req.params.id, dto, adminUser);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getMovementsDetail(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await sessionsService.getSessionMovementsDetail(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getSalesByPaymentMethod(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await sessionsService.getSessionSalesByPaymentMethod(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
