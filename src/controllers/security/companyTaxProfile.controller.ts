import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { UpsertCompanyTaxProfileDto } from '@/models/security/companyTaxProfile.dto';
import * as companyTaxProfileService from '@/services/security/companyTaxProfile.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention as employees/users/roles controllers: P0001 is
 * a business-rule validation failure here (missing legal_name/rtn, no
 * company tax profile registered yet for the logo routes), mapped to
 * 400 — never 401 (auth-only).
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

export async function getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await companyTaxProfileService.getCompanyTaxProfile();
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function upsertProfile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as UpsertCompanyTaxProfileDto;
  try {
    const idCompanyTaxProfile = await companyTaxProfileService.upsertCompanyTaxProfile(dto);
    res.json(ok({ id_company_tax_profile: idCompanyTaxProfile }));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * Upload flow: `uploadSingle()` (multer, memoryStorage) has already run
 * as route middleware and populated `req.file.buffer` — the raw client
 * buffer never touched disk. Mimetype allowlist + size cap are already
 * enforced by multer's `fileFilter`/`limits` before this handler runs.
 * Here: re-encode via sharp + write under a server-generated filename
 * (`saveCompanyLogoFile`), THEN persist the resulting relative URL via
 * `ps_set_company_logo` — the SQL function only ever receives a URL
 * string, never the binary.
 */
export async function setLogo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json(fail('Debe adjuntar un archivo de imagen.', 400));
      return;
    }

    const logoUrl = await companyTaxProfileService.saveCompanyLogoFile(
      req.file.buffer,
      req.file.mimetype,
    );
    const result = await companyTaxProfileService.setCompanyLogo(logoUrl);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function clearLogo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await companyTaxProfileService.clearCompanyLogo();
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
