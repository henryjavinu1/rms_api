import {
  IsArray,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

/**
 * SALES [RMS Módulos 15, 16, 20; CU-05]. Maps 4 of the 11 `sales.*`
 * functions from `database/functions/07_sales.sql` — sales-module, phase
 * 8/9 of the rms_api plan, PR 1/2 (register sale + queries). The remaining
 * 7 functions (invoice/fiscal-note void/create + their queries) are PR 2/2.
 *
 * `sales.fn_get_active_fiscal_authorization(p_id_branch, p_document_type
 * DEFAULT 'FACTURA')` and `sales.fn_generate_invoice_number
 * (p_id_fiscal_authorization)` are NOT mapped to any route in this module —
 * both are internal helpers consumed only by `ps_register_sale` (confirmed
 * by reading the function body: `fn_get_active_fiscal_authorization` is
 * called to look up the active CAI before invoicing, `fn_generate_invoice_number`
 * is called right after to compute the next correlative) and, in PR 2/2,
 * by `ps_create_fiscal_note` for the same lookup/correlative pattern on
 * credit/debit notes. Same judgment already used for
 * `inventory.fn_generate_document_number` (not routed, internal helper for
 * purchase-order/receipt flows) — the caller never chooses the fiscal
 * authorization or the next invoice number directly; both are derived
 * server-side as part of `ps_register_sale`'s atomic transaction. A
 * "preview next invoice number" read-only endpoint was considered (the
 * frontend could want to show the number before confirming a sale) but
 * rejected: `fn_generate_invoice_number` is NOT idempotent — each call
 * computes the correlative from `MAX(invoice_number)` already emitted,
 * so a preview call and the real call could race and skip/collide numbers
 * without an advisory lock, which `ps_register_sale` does not take. Exposing
 * it safely would require new locking semantics out of scope for this PR.
 */

/**
 * A single `sale_payments` entry inside `ps_register_sale`'s `p_payments`
 * jsonb array. Confirmed against the function body (lines 149-163): each
 * element is read as `v_payment->>'id_payment_method'` (cast to uuid),
 * `v_payment->>'amount'` (cast to numeric, required), `v_payment->>
 * 'amount_tendered'` (cast to numeric, optional — only meaningful for cash,
 * `NULLIF(...,'')` so blank/absent is treated as NULL) and `v_payment->>
 * 'reference'` (optional text, REQUIRED by the function itself — `RAISE
 * EXCEPTION` — when the payment method is not cash; left optional here and
 * the business rule is deferred to SQL, same judgment as `recipes.dto.ts`).
 *
 * This repo has no `reflect-metadata`, so nested-object arrays cannot use
 * `@ValidateNested()`/`@Type()` (confirmed repo-wide convention, see
 * `recipes.dto.ts`/`branch.dto.ts` headers) — each item is instead
 * validated manually in the service layer (shape + UUID/number checks)
 * before being JSON-stringified into `p_payments`.
 */
export interface SalePaymentInput {
  idPaymentMethod: string;
  amount: number;
  amountTendered?: number;
  reference?: string;
}

/**
 * Maps `ps_register_sale(p_id_order, p_id_user, p_id_cash_register_session,
 * p_payments, p_document_type DEFAULT 'TICKET', p_id_customer DEFAULT NULL,
 * p_item_ids DEFAULT NULL, p_discount DEFAULT 0, p_tip_amount DEFAULT 0,
 * p_walkin_customer_name DEFAULT NULL)`.
 *
 * `p_id_user` is NOT part of this DTO — it is taken from `req.auth.idUser`
 * in the controller, same self-identity convention as `p_id_user` on
 * `ps_create_cash_movement`/`p_closed_by` on `ps_create_cash_closure`
 * (cash-registers-module): it is the SECOND positional SQL param, has no
 * DEFAULT (required, NOT NULL), and represents "who is closing/collecting
 * this sale right now" — the cashier operating the open cash-register
 * session, recorded on `sales.sales.id_user` for audit. There is no
 * legitimate case for registering a sale "as" a different cashier via this
 * endpoint.
 *
 * `idItemIds` travels as a plain `string[]` (uuid[] over the wire), same
 * no-cast convention already proven for `TransferOrderItemsDto.itemIds`
 * (operation-module) — `pg` binds it to `uuid[]`; `NULL`/omitted means
 * "charge every pending item on the order" (full-sale flow, CU-05's main
 * path), matching the SQL default.
 */
export class RegisterSaleDto {
  @IsUUID()
  idOrder!: string;

  @IsUUID()
  idCashRegisterSession!: string;

  @IsArray()
  payments!: SalePaymentInput[];

  @IsOptional()
  @IsIn(['TICKET', 'FACTURA'])
  documentType?: string;

  @IsOptional()
  @IsUUID()
  idCustomer?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  itemIds?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  tipAmount?: number;

  @IsOptional()
  @IsString()
  walkinCustomerName?: string;
}

/**
 * Query-param filters for `fn_get_sales_filters(p_id_cash_register_session
 * DEFAULT NULL, p_id_customer DEFAULT NULL, p_status DEFAULT NULL,
 * p_date_from DEFAULT NULL, p_date_to DEFAULT NULL, p_limit DEFAULT 20,
 * p_page DEFAULT 1)`. Bound via `validateQueryDto` against `req.query` —
 * GET / has no body. `limit`/`page` are validated as strings here and
 * coerced to `number` in the service layer (no `@Type()` — this repo has
 * no `reflect-metadata`), same convention as `GetCashMovementsFiltersDto`.
 */
export class GetSalesFiltersDto {
  @IsOptional()
  @IsUUID()
  idCashRegisterSession?: string;

  @IsOptional()
  @IsUUID()
  idCustomer?: string;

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
