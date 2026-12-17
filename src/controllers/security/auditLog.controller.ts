import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { GetAuditLogFiltersDto } from '@/models/security/auditLog.dto';
import * as auditLogService from '@/services/security/auditLog.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention as fiscalAuthorizations/taxRates/paymentMethods/
 * roles/employees/users controllers: P0001 is a business-rule validation
 * failure here, mapped to 400 — never 401 (auth-only). `fn_get_audit_log_filters`
 * has no RAISE EXCEPTION branch in the SQL, but handleError is kept for
 * consistency and future-proofing (e.g. invalid date range added later).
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

export async function getFilters(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.query as unknown as GetAuditLogFiltersDto;
  try {
    const result = await auditLogService.getAuditLogFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
