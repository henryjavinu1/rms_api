import { query } from '@/helpers/db.helper';
import { CreateFiscalNoteDto, GetInvoicesFiltersDto } from '@/models/sales/invoices.dto';

/** `fn_get_invoice_by_id_full` RETURNS json (single object) — read via `rows[0].result`. */
export interface InvoiceFull {
  id_fiscal_invoice: string;
  invoice_number: string;
  issuer_legal_name: string;
  issuer_rtn: string;
  customer_name: string;
  customer_rtn: string | null;
  sub_total: number;
  total_discount: number;
  total_tax: number;
  total: number;
  status: string;
  issued_at: string;
  voided_at: string | null;
  void_reason: string | null;
  tax_breakdown: Array<{
    label: string;
    percentage: number;
    taxable_amount: number;
    tax_amount: number;
  }>;
}

/** Row shape returned by `fn_get_invoices_filters` (RETURNS TABLE). */
export interface FnGetInvoicesFiltersRow {
  id_fiscal_invoice: string;
  invoice_number: string;
  customer_name: string;
  total: number;
  status: string;
  issued_at: string;
  total_count: string;
}

/** `ps_create_fiscal_note` RETURNS TABLE (single row) — read via the full `rows` array. */
export interface CreateFiscalNoteRow {
  o_id_fiscal_note: string;
  o_note_number: string;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

interface QueryRow<T> {
  result: T;
}

/** `fn_get_invoice_by_id_full(p_id_fiscal_invoice)` RETURNS json — read via `rows[0].result`. */
export async function getInvoiceByIdFull(idFiscalInvoice: string): Promise<InvoiceFull> {
  const rows = await query<QueryRow<InvoiceFull>>(
    'SELECT sales.fn_get_invoice_by_id_full($1) AS result',
    [idFiscalInvoice],
  );
  return rows[0].result;
}

/**
 * `fn_get_invoices_filters(p_id_branch DEFAULT NULL, p_status DEFAULT NULL,
 * p_date_from DEFAULT NULL, p_date_to DEFAULT NULL, p_limit DEFAULT 20,
 * p_page DEFAULT 1)` RETURNS TABLE.
 */
export async function getInvoicesFilters(
  dto: GetInvoicesFiltersDto,
): Promise<FnGetInvoicesFiltersRow[]> {
  return query<FnGetInvoicesFiltersRow>(
    'SELECT * FROM sales.fn_get_invoices_filters($1, $2, $3, $4, $5, $6)',
    [
      dto.idBranch ?? null,
      dto.status ?? null,
      dto.dateFrom ?? null,
      dto.dateTo ?? null,
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/**
 * `ps_void_invoice(p_id_fiscal_invoice, p_reason, p_voided_by)` RETURNS
 * text. `idVoidedBy` is passed in separately by the controller (from
 * `req.auth.idUser`), not part of the DTO — see `invoices.dto.ts#VoidInvoiceDto`
 * header for why it is self-identity.
 */
export async function voidInvoice(
  idFiscalInvoice: string,
  reason: string,
  idVoidedBy: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT sales.ps_void_invoice($1, $2, $3) AS result',
    [idFiscalInvoice, reason, idVoidedBy],
  );
  return rows[0].result;
}

/**
 * `ps_create_fiscal_note(p_id_fiscal_invoice, p_note_type, p_amount,
 * p_reason, p_id_user)` RETURNS TABLE (single row) — read via the full
 * `rows` array, same pattern as `ps_register_sale` (PR 1/2). `idUser` is
 * passed in separately by the controller (from `req.auth.idUser`), not
 * part of the DTO.
 */
export async function createFiscalNote(
  idFiscalInvoice: string,
  dto: CreateFiscalNoteDto,
  idUser: string,
): Promise<CreateFiscalNoteRow> {
  const rows = await query<CreateFiscalNoteRow>(
    'SELECT * FROM sales.ps_create_fiscal_note($1, $2, $3, $4, $5)',
    [idFiscalInvoice, dto.noteType, dto.amount, dto.reason, idUser],
  );
  return rows[0];
}

/**
 * `ps_void_fiscal_note(p_id_fiscal_note, p_reason)` RETURNS text. No actor
 * param — confirmed by reading the function body (see `invoices.dto.ts#VoidFiscalNoteDto`
 * header).
 */
export async function voidFiscalNote(idFiscalNote: string, reason: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT sales.ps_void_fiscal_note($1, $2) AS result',
    [idFiscalNote, reason],
  );
  return rows[0].result;
}
