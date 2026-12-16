import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateUserDto,
  GetUsersFiltersDto,
  SetUserStateDto,
  ToggleUserStatusDto,
  UpdateUserDto,
} from '@/models/security/users.dto';
import * as usersService from '@/services/security/users.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. In this
 * module (unlike auth) P0001 maps to 400 — these are business-rule
 * validation failures (not-found, duplicate nick_name, invalid state),
 * never an authentication failure.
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
    const result = await usersService.getUserByIdFull(req.params.id);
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
  const dto = req.query as unknown as GetUsersFiltersDto;
  try {
    const result = await usersService.getUsersFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateUserDto;
  try {
    const result = await usersService.createUser(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateUserDto;
  try {
    const result = await usersService.updateUser(req.params.id, dto);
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
  const dto = req.body as ToggleUserStatusDto;
  try {
    const result = await usersService.toggleUserStatus(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function setState(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as SetUserStateDto;
  try {
    const result = await usersService.setUserState(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await usersService.deleteUser(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
