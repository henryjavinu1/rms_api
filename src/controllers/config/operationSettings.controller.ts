import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { UpsertOperationSettingsDto } from '@/models/config/operationSettings.dto';
import * as operationSettingsService from '@/services/config/operationSettings.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention as printers/stations controllers: P0001 -> 400
 * (branch not found, invalid inventory_deduction_moment/order_number_reset),
 * never 401 (auth-only).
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

export async function getByBranch(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await operationSettingsService.getOperationSettings(req.params.idBranch);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function upsertByBranch(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as UpsertOperationSettingsDto;
  try {
    const idOperationSetting = await operationSettingsService.upsertOperationSettings(
      req.params.idBranch,
      dto,
    );
    res.json(ok({ id_operation_setting: idOperationSetting }));
  } catch (err) {
    handleError(err, res, next);
  }
}
