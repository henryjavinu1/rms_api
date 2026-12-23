import { IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

/**
 * INVOICES + FISCAL NOTES [RMS Módulos 15, 16, 20; CU-05; 23.5-23.7]. Maps
 * the remaining 5 of the 11 `sales.*` functions from
 * `database/functions/07_sales.sql` — sales-module, phase 8/9 of the
 * rms_api plan, PR 2/2 (FINAL PR of the module, and of the entire
 * business-module phase of the rms_api plan). PR 1/2 covered
 * `ps_register_sale`/`fn_get_sale_by_id_full`/`fn_get_sales_filters`.
 *
 * `sales.fn_get_active_fiscal_authorization`/`sales.fn_generate_invoice_number`
 * remain internal helpers, NOT mapped to any route — confirmed again by
 * reading `ps_create_fiscal_note`'s body in this PR: it calls both exactly
 * the same way `ps_register_sale` does (CAI lookup, then correlative
 * generation) to issue a credit/debit note's own invoice-style number. Same
 * judgment as `sales.dto.ts` (PR 1/2) and `inventory.fn_generate_document_number`.
 */

/**
 * Query-param filters for `fn_get_invoices_filters(p_id_branch DEFAULT
 * NULL, p_status DEFAULT NULL, p_date_from DEFAULT NULL, p_date_to DEFAULT
 * NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`. Bound via `validateQueryDto`
 * against `req.query` — GET / has no body. `limit`/`page` validated as
 * strings here, coerced to `number` in the service layer (no `@Type()` —
 * this repo has no `reflect-metadata`), same convention as
 * `GetSalesFiltersDto` (PR 1/2).
 */
export class GetInvoicesFiltersDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `ps_void_invoice(p_id_fiscal_invoice, p_reason, p_voided_by)`
 * [RMS 23.7] — "anular factura, solo administrador (permiso verificado en
 * backend)" per the function's own SQL comment. `idFiscalInvoice` travels
 * via the route param (`POST /invoices/:id/void`), not here.
 *
 * `p_voided_by` IS self-identity, `req.auth.idUser` — confirmed by reading
 * the function body (PR2 open question from the proposal, now resolved):
 * `p_voided_by` is forwarded verbatim into `security.ps_log_audit(p_voided_by,
 * 'INVOICE_VOID', ...)` as BOTH the audit actor AND the audit target-user
 * (5th and 9th positional args are the same value) — it records who
 * physically performed the void action right now, not an arbitrary
 * approving admin chosen from a dropdown. The "solo administrador" rule
 * from the SQL comment is a PERMISSION check (who is allowed to call this
 * endpoint at all), handled by backend authorization middleware/permissions
 * — not by letting the caller pick a different `p_voided_by`. Same
 * self-identity convention as `VoidManualMovementDto`/`p_id_user` on
 * `inventory.ps_void_manual_movement`.
 *
 * `reason` is SQL-required (RAISE EXCEPTION if blank).
 */
export class VoidInvoiceDto {
  @IsString()
  reason!: string;
}

/**
 * Maps `ps_create_fiscal_note(p_id_fiscal_invoice, p_note_type, p_amount,
 * p_reason, p_id_user)` [RMS 23.5]. `idFiscalInvoice` travels via the route
 * param (`POST /invoices/:id/fiscal-notes`), not here.
 *
 * `p_id_user` IS self-identity, `req.auth.idUser` — confirmed by reading the
 * function body: forwarded verbatim into `security.ps_log_audit(p_id_user,
 * p_note_type, 'fiscal_notes', ...)` as the audit actor, same "who is doing
 * this right now" judgment as `VoidInvoiceDto`/`p_voided_by` above and as
 * `p_id_user` on `ps_register_sale` (PR 1/2).
 *
 * `noteType` maps to `p_note_type` — SQL validates it's one of
 * `NOTA_CREDITO`/`NOTA_DEBITO` (case-insensitive, `UPPER()`'d internally)
 * via `RAISE EXCEPTION`; mirrored here with `@IsIn` for a fast 400 before
 * ever reaching Postgres, same early-validation judgment already used for
 * `RegisterSaleDto.documentType`. `amount`/`reason` are also SQL-required
 * (amount > 0, reason non-blank) — left to Postgres to enforce the business
 * rule (amount must also not exceed the invoice total for NOTA_CREDITO,
 * SQL-only, not duplicated here).
 */
export class CreateFiscalNoteDto {
  @IsIn(['NOTA_CREDITO', 'NOTA_DEBITO'])
  noteType!: string;

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsString()
  reason!: string;
}

/**
 * Maps `ps_void_fiscal_note(p_id_fiscal_note, p_reason)` [23.5]. Confirmed
 * by reading the function body: there is NO actor parameter at all (unlike
 * `ps_void_invoice`/`ps_create_fiscal_note` above) — `idFiscalNote` travels
 * via the route param (`POST /fiscal-notes/:idNote/void`), `reason` is the
 * only input, SQL-required (RAISE EXCEPTION if blank).
 */
export class VoidFiscalNoteDto {
  @IsString()
  reason!: string;
}
