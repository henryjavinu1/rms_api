import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateTableDto,
  GetTablesFloorFiltersDto,
  ReserveTableDto,
  SetTableServiceDto,
  UpdateTableDto,
} from '@/models/operation/tables.dto';
import * as tablesService from '@/services/operation/tables.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reused across config/inventory/customers: P0001 is a
 * business-rule validation failure here (invalid number/capacity, area
 * not found, duplicate table number, invalid status transition for
 * delete/reserve/cancel/clean/service), mapped to 400 — never 401
 * (auth-only).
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

export async function listFloor(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetTablesFloorFiltersDto;
  try {
    const result = await tablesService.getTablesFloor(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateTableDto;
  try {
    const idTable = await tablesService.createTable(dto);
    res.json(ok({ id_table: idTable }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateTableDto;
  try {
    const idTable = await tablesService.updateTable(req.params.id, dto);
    res.json(ok({ id_table: idTable }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const message = await tablesService.deleteTable(req.params.id);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function reserve(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as ReserveTableDto;
  try {
    const idTable = await tablesService.reserveTable(req.params.id, dto);
    res.json(ok({ id_table: idTable }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function cancelReservation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const idTable = await tablesService.cancelReservation(req.params.id);
    res.json(ok({ id_table: idTable }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function markClean(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idTable = await tablesService.markTableClean(req.params.id);
    res.json(ok({ id_table: idTable }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function setService(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as SetTableServiceDto;
  try {
    const idTable = await tablesService.setTableService(req.params.id, dto);
    res.json(ok({ id_table: idTable }));
  } catch (err) {
    handleError(err, res, next);
  }
}
