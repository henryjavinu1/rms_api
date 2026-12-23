import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateSupplierBankAccountDto,
  UpdateSupplierBankAccountDto,
} from '@/models/inventory/supplierBankAccounts.dto';
import * as supplierBankAccountsService from '@/services/inventory/supplierBankAccounts.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in every inventory PR since PR-01 (summary #592):
 * P0001 is a business-rule validation failure here (supplier not found,
 * bank account not found), mapped to 400 — never 401 (auth-only).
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
  try {
    const result = await supplierBankAccountsService.getSupplierBankAccounts(req.params.idSupplier);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateSupplierBankAccountDto;
  try {
    const result = await supplierBankAccountsService.createSupplierBankAccount(
      req.params.idSupplier,
      dto,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateSupplierBankAccountDto;
  try {
    const result = await supplierBankAccountsService.updateSupplierBankAccount(
      req.params.idAccount,
      dto,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await supplierBankAccountsService.deleteSupplierBankAccount(req.params.idAccount);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
