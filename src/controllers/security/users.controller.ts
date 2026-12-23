import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  ChangeOwnPasswordDto,
  ResetUserPasswordDto,
  SaveUserMenuAccessDto,
  SetUserPinDto,
} from '@/models/security/userSelfService.dto';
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

/**
 * Self-service password change. `idUser` is taken from `req.auth.idUser`
 * (populated by `validarJwt` from the signed JWT) — NEVER from the body
 * or path. This is the only way to change YOUR OWN password; it cannot
 * target a different user even if an `id`/`idUser` field is sent in the
 * body, because that field is never read here.
 */
export async function changeOwnPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as ChangeOwnPasswordDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await usersService.changeOwnPassword(idUser, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/** Admin resets another user's password. `idUser` comes from the path param. */
export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as ResetUserPasswordDto;
  try {
    const result = await usersService.resetUserPassword(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function setPin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as SetUserPinDto;
  try {
    const result = await usersService.setUserPin(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function saveMenuAccess(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as SaveUserMenuAccessDto;
  try {
    const result = await usersService.saveUserMenuAccess(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getMenuAccess(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await usersService.getUserMenuAccess(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `idUser` is taken from `req.auth.idUser` (NOT from a path/body value) —
 * returns the authenticated user's OWN menu access, never a third
 * party's.
 */
export async function getMenuAccessSelf(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const idUser = req.auth!.idUser;
    const result = await usersService.getUserMenuAccessSelf(idUser);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function getMenuCatalog(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await usersService.getMenuCatalog();
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
