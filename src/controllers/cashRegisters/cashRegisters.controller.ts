import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  AssignCashRegisterUserDto,
  CreateCashRegisterDto,
  GetCashRegistersFiltersDto,
  UpdateCashRegisterDto,
} from '@/models/cashRegisters/cashRegisters.dto';
import * as cashRegistersService from '@/services/cashRegisters/cashRegisters.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reused across config/inventory/customers/operation: P0001 is
 * a business-rule validation failure here (missing name, branch not
 * found, duplicate cash register name in branch, cash register not
 * found, cash register still has an open session on delete, user not
 * found), mapped to 400 — never 401 (auth-only).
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
  const dto = req.query as unknown as GetCashRegistersFiltersDto;
  try {
    const result = await cashRegistersService.getCashRegistersFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateCashRegisterDto;
  try {
    const idCashRegister = await cashRegistersService.createCashRegister(dto);
    res.json(ok({ id_cash_register: idCashRegister }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateCashRegisterDto;
  try {
    const message = await cashRegistersService.updateCashRegister(req.params.id, dto);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const message = await cashRegistersService.deleteCashRegister(req.params.id);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_assigned_by` is taken from `req.auth.idUser` (NOT from the body) —
 * "who is assigning this user to the cash register right now", same
 * self-identity convention already established for
 * `ps_create_order`/`ps_create_delivery_order` (operation-module). The
 * SQL param has no DEFAULT (required, NOT NULL) but it is never the
 * person BEING assigned (`p_id_user`, which DOES travel via the body —
 * business data, a different employee).
 */
export async function assignUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as AssignCashRegisterUserDto;
  try {
    const assignedBy = req.auth!.idUser;
    const idCashRegisterUser = await cashRegistersService.assignCashRegisterUser(
      req.params.id,
      dto,
      assignedBy,
    );
    res.json(ok({ id_cash_register_user: idCashRegisterUser }));
  } catch (err) {
    handleError(err, res, next);
  }
}
