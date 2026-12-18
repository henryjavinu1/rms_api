import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateCustomerDto,
  GetCustomersFiltersDto,
  ToggleCustomerStatusDto,
  UpdateCustomerDto,
} from '@/models/customers/customers.dto';
import * as customersService from '@/services/customers/customers.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reused across config/inventory: P0001 is a business-rule
 * validation failure here (missing required field, duplicate email/RTN,
 * customer not found), mapped to 400 — never 401 (auth-only).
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

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await customersService.getCustomerByIdFull(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `GET /customers/by-phone/:phone` — mounted ahead of `/:id` in
 * `customers.routes.ts` so the literal `by-phone` segment is not swallowed
 * by the `:id` param route (same ordering concern as `/default`).
 */
export async function getByPhone(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await customersService.getCustomerByPhone(req.params.phone);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getFilters(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetCustomersFiltersDto;
  try {
    const result = await customersService.getCustomersFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateCustomerDto;
  try {
    const result = await customersService.createCustomer(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateCustomerDto;
  try {
    const idCustomer = await customersService.updateCustomer(req.params.id, dto);
    res.json(ok({ id_customer: idCustomer }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function toggleStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as ToggleCustomerStatusDto;
  try {
    const idCustomer = await customersService.toggleCustomerStatus(
      req.params.id,
      dto.activeStatus,
    );
    res.json(ok({ id_customer: idCustomer }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idCustomer = await customersService.deleteCustomer(req.params.id);
    res.json(ok({ id_customer: idCustomer }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `GET /customers/default` — not a mutation, consumed internally by
 * `sales.ps_register_sale` when no customer is supplied; exposed as a
 * plain read-only route so the FE can resolve the "Consumidor Final" id
 * without a separate lookup-by-code endpoint.
 */
export async function getDefault(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const idCustomer = await customersService.getDefaultCustomerId();
    res.json(ok({ id_customer: idCustomer }));
  } catch (err) {
    handleError(err, res, next);
  }
}
