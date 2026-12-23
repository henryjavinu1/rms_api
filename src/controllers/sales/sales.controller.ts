import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { GetSalesFiltersDto, RegisterSaleDto } from '@/models/sales/sales.dto';
import * as salesService from '@/services/sales/sales.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention reused across config/inventory/customers/
 * operation/cash-registers: P0001 is a business-rule validation failure
 * here (order does not exist or no longer admits payment, no open cash
 * register session, no pending items to charge, invalid payment method,
 * card/transfer payment missing a reference, payments sum does not cover
 * the total, FACTURA requires a customer with a valid RTN, no active fiscal
 * authorization (CAI) for the branch, CAI range exhausted — plus client-side
 * `payments` shape errors from `sales.service.ts#validatePayments`), mapped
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

/**
 * `p_id_user` is taken from `req.auth.idUser` (NOT from the body) — "who is
 * closing/collecting this sale right now", same self-identity convention
 * established for `p_id_user` on `ps_create_cash_movement`. The SQL param
 * has no DEFAULT (required, NOT NULL), and is the second positional
 * parameter of `ps_register_sale`.
 */
export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as RegisterSaleDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await salesService.registerSale(dto, idUser);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await salesService.getSaleByIdFull(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetSalesFiltersDto;
  try {
    const result = await salesService.getSalesFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
