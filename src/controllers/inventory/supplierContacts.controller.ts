import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { CreateSupplierContactDto, UpdateSupplierContactDto } from '@/models/inventory/supplierContacts.dto';
import * as supplierContactsService from '@/services/inventory/supplierContacts.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in every inventory PR since PR-01 (summary #592):
 * P0001 is a business-rule validation failure here (supplier not found,
 * contact not found), mapped to 400 — never 401 (auth-only).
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
    const result = await supplierContactsService.getSupplierContacts(req.params.idSupplier);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateSupplierContactDto;
  try {
    const result = await supplierContactsService.createSupplierContact(req.params.idSupplier, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateSupplierContactDto;
  try {
    const result = await supplierContactsService.updateSupplierContact(req.params.idContact, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await supplierContactsService.deleteSupplierContact(req.params.idContact);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
