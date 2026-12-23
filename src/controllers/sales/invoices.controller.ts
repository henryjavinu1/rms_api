import { NextFunction, Request, Response } from 'express';
import { fail, ok } from '@/helpers/response.helper';
import { CreateFiscalNoteDto, GetInvoicesFiltersDto, VoidFiscalNoteDto, VoidInvoiceDto } from '@/models/sales/invoices.dto';
import * as invoicesService from '@/services/sales/invoices.service';

interface PgError extends Error {
  code?: string;
}

/**
 * `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. Same
 * module-wide convention reused across config/inventory/customers/
 * operation/cash-registers/sales: P0001 is a business-rule validation
 * failure here (invoice does not exist or is already voided, void reason
 * missing, note_type invalid, amount must be greater than zero, credit-note
 * amount exceeds the invoice total, invoice does not exist or is voided
 * (fiscal-note creation), no active fiscal authorization (CAI) for the
 * branch, CAI range exhausted, fiscal note does not exist or is already
 * voided), mapped to 400 — never 401 (auth-only).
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
    const result = await invoicesService.getInvoiceByIdFull(req.params.id);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.query as unknown as GetInvoicesFiltersDto;
  try {
    const result = await invoicesService.getInvoicesFilters(dto);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_voided_by` is taken from `req.auth.idUser` (NOT from the body) — same
 * self-identity convention as `register` (`sales.controller.ts`, PR 1/2),
 * see `invoices.dto.ts#VoidInvoiceDto` header for the full rationale.
 */
export async function voidInvoice(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as VoidInvoiceDto;
  try {
    const idVoidedBy = req.auth!.idUser;
    const result = await invoicesService.voidInvoice(req.params.id, dto.reason, idVoidedBy);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/**
 * `p_id_user` is taken from `req.auth.idUser` (NOT from the body) — same
 * self-identity convention as `voidInvoice` above, see
 * `invoices.dto.ts#CreateFiscalNoteDto` header for the full rationale.
 */
export async function createFiscalNote(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as CreateFiscalNoteDto;
  try {
    const idUser = req.auth!.idUser;
    const result = await invoicesService.createFiscalNote(req.params.id, dto, idUser);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}

/** `ps_void_fiscal_note` has no actor param — see `invoices.dto.ts#VoidFiscalNoteDto` header. */
export async function voidFiscalNote(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as VoidFiscalNoteDto;
  try {
    const result = await invoicesService.voidFiscalNote(req.params.idNote, dto.reason);
    res.json(ok(result));
  } catch (err) {
    handleError(err, res, next);
  }
}
