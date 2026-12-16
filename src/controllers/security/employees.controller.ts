import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateEmployeeDto,
  GetEmployeesFiltersDto,
  ToggleEmployeeStatusDto,
  UpdateEmployeeDto,
} from '@/models/security/employees.dto';
import * as employeesService from '@/services/security/employees.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention as users/roles controllers: P0001 is a
 * business-rule validation failure here (not-found, duplicate dni/email,
 * employee has an associated user), mapped to 400 — never 401 (auth-only).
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

export async function getPositions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await employeesService.getPositions();
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await employeesService.getEmployeeByIdFull(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getFilters(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.query as unknown as GetEmployeesFiltersDto;
  try {
    const result = await employeesService.getEmployeesFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getWithoutUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await employeesService.getEmployeesWithoutUser();
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateEmployeeDto;
  try {
    const result = await employeesService.createEmployee(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateEmployeeDto;
  try {
    const result = await employeesService.updateEmployee(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function toggleStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as ToggleEmployeeStatusDto;
  try {
    const result = await employeesService.toggleEmployeeStatus(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await employeesService.deleteEmployee(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
