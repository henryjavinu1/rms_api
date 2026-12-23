import { query } from '@/helpers/db.helper';
import { GetSalesFiltersDto, RegisterSaleDto, SalePaymentInput } from '@/models/sales/sales.dto';

/** `ps_register_sale` RETURNS TABLE (single row) — read via the full `rows` array. */
export interface RegisterSaleRow {
  o_id_sale: string;
  o_sales_code: string;
  o_change_due: number;
  o_id_fiscal_invoice: string | null;
  o_invoice_number: string | null;
}

/** `fn_get_sale_by_id_full` RETURNS json (single object) — read via `rows[0].result`. */
export interface SaleFull {
  id_sale: string;
  sales_code: string;
  id_order: string;
  type: string;
  status: string;
  sub_total: number;
  discount: number;
  iva: number;
  tip_amount: number;
  total: number;
  customer_name: string;
  created_at: string;
  items: Array<{ product_name: string; quantity: number; price: number; sub_total: number }>;
  payments: Array<{ method: string; amount: number; reference: string | null; change_due: number }>;
  invoice: { invoice_number: string; status: string } | null;
}

/** Row shape returned by `fn_get_sales_filters` (RETURNS TABLE). */
export interface FnGetSalesFiltersRow {
  id_sale: string;
  sales_code: string;
  type: string;
  total: number;
  status: string;
  created_at: string;
  total_count: string;
}

interface QueryRow<T> {
  result: T;
}

interface ClientValidationError extends Error {
  code?: string;
}

/**
 * Same `RAISE EXCEPTION` → SQLSTATE P0001 → 400 convention used module-wide
 * (see `sales.controller.ts#handleError`) is reused here for client-side
 * `payments` shape errors raised before ever reaching Postgres — one single
 * error-to-400 path for the whole register-sale flow instead of two. Same
 * pattern as `recipes.service.ts#clientValidationError` (inventory-module).
 */
function clientValidationError(message: string): ClientValidationError {
  const err = new Error(message) as ClientValidationError;
  err.code = 'P0001';
  return err;
}

/**
 * Validates the shape of each `p_payments` jsonb element client-side before
 * it ever reaches Postgres. This repo has no `reflect-metadata`, so nested
 * arrays of plain objects cannot use `@ValidateNested()`/`@Type()` (see
 * `sales.dto.ts` header) — this is the manual equivalent, mirroring
 * `recipes.service.ts#validateRecipeItems` (inventory-module). Deeper rules
 * (payment method must exist, card/transfer requires a reference, sum must
 * cover the total) are intentionally left to `ps_register_sale` itself —
 * not duplicated here.
 */
function validatePayments(payments: unknown): asserts payments is SalePaymentInput[] {
  if (!Array.isArray(payments) || payments.length === 0) {
    throw clientValidationError('payments debe ser un arreglo con al menos un elemento.');
  }

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  payments.forEach((payment, index) => {
    if (typeof payment !== 'object' || payment === null) {
      throw clientValidationError(`payments[${index}] debe ser un objeto.`);
    }

    const candidate = payment as Record<string, unknown>;

    if (typeof candidate.idPaymentMethod !== 'string' || !uuidPattern.test(candidate.idPaymentMethod)) {
      throw clientValidationError(`payments[${index}].idPaymentMethod debe ser un uuid válido.`);
    }

    if (typeof candidate.amount !== 'number' || Number.isNaN(candidate.amount)) {
      throw clientValidationError(`payments[${index}].amount debe ser un número.`);
    }

    if (
      candidate.amountTendered !== undefined &&
      (typeof candidate.amountTendered !== 'number' || Number.isNaN(candidate.amountTendered))
    ) {
      throw clientValidationError(`payments[${index}].amountTendered debe ser un número.`);
    }

    if (candidate.reference !== undefined && typeof candidate.reference !== 'string') {
      throw clientValidationError(`payments[${index}].reference debe ser texto.`);
    }
  });
}

/** Builds the `p_payments` jsonb payload from the validated DTO array. */
function buildPaymentsPayload(payments: SalePaymentInput[]): string {
  return JSON.stringify(
    payments.map((payment) => ({
      id_payment_method: payment.idPaymentMethod,
      amount: payment.amount,
      amount_tendered: payment.amountTendered ?? null,
      reference: payment.reference ?? null,
    })),
  );
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * `ps_register_sale(p_id_order, p_id_user, p_id_cash_register_session,
 * p_payments, p_document_type DEFAULT 'TICKET', p_id_customer DEFAULT NULL,
 * p_item_ids DEFAULT NULL, p_discount DEFAULT 0, p_tip_amount DEFAULT 0,
 * p_walkin_customer_name DEFAULT NULL)` RETURNS TABLE (single row) — read
 * via the full `rows` array. `idUser` is passed in separately by the
 * controller (from `req.auth.idUser`), not part of the DTO. `payments` is
 * validated client-side (see `validatePayments` above) and serialized to a
 * jsonb-compatible JSON string before being passed as `$4` — `pg` sends a
 * JS string as `text`, and Postgres implicitly casts it to `jsonb` for a
 * `jsonb`-typed function parameter.
 */
export async function registerSale(dto: RegisterSaleDto, idUser: string): Promise<RegisterSaleRow> {
  validatePayments(dto.payments);
  const paymentsPayload = buildPaymentsPayload(dto.payments);

  const rows = await query<RegisterSaleRow>(
    'SELECT * FROM sales.ps_register_sale($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
    [
      dto.idOrder,
      idUser,
      dto.idCashRegisterSession,
      paymentsPayload,
      dto.documentType ?? null,
      dto.idCustomer ?? null,
      dto.itemIds ?? null,
      dto.discount ?? null,
      dto.tipAmount ?? null,
      dto.walkinCustomerName ?? null,
    ],
  );
  return rows[0];
}

/** `fn_get_sale_by_id_full(p_id_sale)` RETURNS json — read via `rows[0].result`. */
export async function getSaleByIdFull(idSale: string): Promise<SaleFull> {
  const rows = await query<QueryRow<SaleFull>>(
    'SELECT sales.fn_get_sale_by_id_full($1) AS result',
    [idSale],
  );
  return rows[0].result;
}

/**
 * `fn_get_sales_filters(p_id_cash_register_session DEFAULT NULL,
 * p_id_customer DEFAULT NULL, p_status DEFAULT NULL, p_date_from DEFAULT
 * NULL, p_date_to DEFAULT NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`
 * RETURNS TABLE.
 */
export async function getSalesFilters(dto: GetSalesFiltersDto): Promise<FnGetSalesFiltersRow[]> {
  return query<FnGetSalesFiltersRow>(
    'SELECT * FROM sales.fn_get_sales_filters($1, $2, $3, $4, $5, $6, $7)',
    [
      dto.idCashRegisterSession ?? null,
      dto.idCustomer ?? null,
      dto.status ?? null,
      dto.dateFrom ?? null,
      dto.dateTo ?? null,
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}
