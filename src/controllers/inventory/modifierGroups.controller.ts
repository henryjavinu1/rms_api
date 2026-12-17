import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import {
  CreateModifierDto,
  CreateModifierGroupDto,
  GetModifierGroupsFiltersDto,
  UpdateModifierDto,
  UpdateModifierGroupDto,
} from '@/models/inventory/modifierGroups.dto';
import * as modifierGroupsService from '@/services/inventory/modifierGroups.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..06: P0001 is a business-rule validation
 * failure here (missing required field, invalid selection_type, group/
 * modifier not found), mapped to 400 — never 401 (auth-only).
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

export async function getFilters(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetModifierGroupsFiltersDto;
  try {
    const result = await modifierGroupsService.getModifierGroupsFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as CreateModifierGroupDto;
  try {
    const result = await modifierGroupsService.createModifierGroup(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as UpdateModifierGroupDto;
  try {
    const result = await modifierGroupsService.updateModifierGroup(req.params.id, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await modifierGroupsService.deleteModifierGroup(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function listModifiers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await modifierGroupsService.getModifiersByGroup(req.params.idGroup);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function createModifier(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as CreateModifierDto;
  try {
    const result = await modifierGroupsService.createModifier(req.params.idGroup, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function updateModifier(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as UpdateModifierDto;
  try {
    const result = await modifierGroupsService.updateModifier(req.params.idModifier, dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function removeModifier(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await modifierGroupsService.deleteModifier(req.params.idModifier);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
