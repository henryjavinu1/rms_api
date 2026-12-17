import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { SetProductModifierGroupsDto } from '@/models/inventory/productModifierGroups.dto';
import * as productModifierGroupsService from '@/services/inventory/productModifierGroups.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention consolidated during security-module (summary
 * #587) and reconfirmed in PR-01..06: P0001 is a business-rule validation
 * failure here (product not found, a modifier group id in the array
 * doesn't exist), mapped to 400 — never 401 (auth-only).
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
    const result = await productModifierGroupsService.getProductModifierGroups(
      req.params.idProduct,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function set(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as SetProductModifierGroupsDto;
  try {
    const result = await productModifierGroupsService.setProductModifierGroups(
      req.params.idProduct,
      dto,
    );
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
