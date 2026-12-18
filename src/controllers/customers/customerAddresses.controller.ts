import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { CreateCustomerAddressDto, UpdateCustomerAddressDto } from '@/models/customers/customerAddresses.dto';
import * as customerAddressesService from '@/services/customers/customerAddresses.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587), reconfirmed every PR since (customers PR A, summary #606):
 * P0001 is a business-rule validation failure here (customer not found,
 * address not found), mapped to 400 — never 401 (auth-only).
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
    const result = await customerAddressesService.getCustomerAddresses(req.params.idCustomer);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateCustomerAddressDto;
  try {
    const result = await customerAddressesService.createCustomerAddress(req.params.idCustomer, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateCustomerAddressDto;
  try {
    const result = await customerAddressesService.updateCustomerAddress(req.params.idAddress, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await customerAddressesService.deleteCustomerAddress(req.params.idAddress);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
