import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { AssignEmployeeTurnoDto, CreateTurnoDto, GetTurnosFiltersDto } from '@/models/cashRegisters/turnos.dto';
import * as turnosService from '@/services/cashRegisters/turnos.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention as `cashRegisters.controller.ts` above
 * (missing name, missing start/end time, branch not found, overlapping
 * turno schedule, turno not found).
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
  const dto = req.query as unknown as GetTurnosFiltersDto;
  try {
    const result = await turnosService.getTurnos(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateTurnoDto;
  try {
    const idTurno = await turnosService.createTurno(dto);
    res.json(ok({ id_turno: idTurno }));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const message = await turnosService.deleteTurno(req.params.id);
    res.json(ok({ message }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * Neither SQL param is "who did this" — `p_id_user` (body) is the
 * employee BEING assigned, `p_id_turno` (route param) is the shift. No
 * `req.auth.idUser` usage here.
 */
export async function assignEmployee(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as AssignEmployeeTurnoDto;
  try {
    const idEmployeeTurno = await turnosService.assignEmployeeTurno(req.params.id, dto);
    res.json(ok({ id_employee_turno: idEmployeeTurno }));
  } catch (err) {
    handleError(err, res, next);
  }
}
