import { query } from '@/helpers/db.helper';
import {
  CreatePurchaseReceiptDto,
  PurchaseReceiptDetailInput,
} from '@/models/inventory/purchaseReceipts.dto';

/** `inventory.fn_get_purchase_receipt_by_id_full` RETURNS json (single object). */
export interface PurchaseReceiptFull {
  id_purchase_receipt: string;
  receipt_number: string;
  id_purchase_order: string;
  receipt_date: string;
  supplier_invoice: string | null;
  status: string;
  details: Array<{
    id_product: string;
    product_name: string;
    quantity_received: number;
    unit_cost: number;
    total_amount: number;
  }>;
}

/** Row shape returned by `inventory.fn_get_purchase_receipts_by_order` (RETURNS TABLE). */
export interface FnGetPurchaseReceiptsByOrderRow {
  id_purchase_receipt: string;
  receipt_number: string;
  receipt_date: string;
  supplier_invoice: string | null;
  status: string;
}

/** `inventory.ps_create_purchase_receipt` RETURNS TABLE (single summary row). */
export interface PsCreatePurchaseReceiptRow {
  o_id_purchase_receipt: string;
  o_receipt_number: string;
}

interface QueryRow<T> {
  result: T;
}

interface ClientValidationError extends Error {
  code?: string;
}

/**
 * Same `RAISE EXCEPTION` → SQLSTATE P0001 → 400 convention used module-wide
 * (see `purchaseReceipts.controller.ts#handleError`) is reused here for
 * client-side `details` shape errors raised before ever reaching Postgres —
 * same pattern as `purchaseOrders.service.ts#clientValidationError`.
 */
function clientValidationError(message: string): ClientValidationError {
  const err = new Error(message) as ClientValidationError;
  err.code = 'P0001';
  return err;
}

/**
 * Validates the shape of each `p_details` jsonb element client-side before
 * it ever reaches Postgres. Same "fail fast with a 400-shaped error, defer
 * the deeper business rule to SQL" judgment as
 * `purchaseOrders.service.ts#validatePurchaseOrderDetails` — existence of
 * `idProduct`, the order-membership check, the quantity-ordered-vs-received
 * guard, and the conditional batch-code/expiration-date requirement
 * (`manage_batches`/`is_perishable`) are all left to
 * `ps_create_purchase_receipt` itself, not duplicated here.
 */
function validatePurchaseReceiptDetails(
  details: unknown,
): asserts details is PurchaseReceiptDetailInput[] {
  if (!Array.isArray(details) || details.length === 0) {
    throw clientValidationError('Debe enviar productos para la recepción.');
  }

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  details.forEach((item, index) => {
    if (typeof item !== 'object' || item === null) {
      throw clientValidationError(`details[${index}] debe ser un objeto.`);
    }

    const candidate = item as Record<string, unknown>;

    if (typeof candidate.idProduct !== 'string' || !uuidPattern.test(candidate.idProduct)) {
      throw clientValidationError(`details[${index}].idProduct debe ser un uuid válido.`);
    }

    if (
      typeof candidate.quantityReceived !== 'number' ||
      Number.isNaN(candidate.quantityReceived)
    ) {
      throw clientValidationError(`details[${index}].quantityReceived debe ser un número.`);
    }

    if (typeof candidate.unitCost !== 'number' || Number.isNaN(candidate.unitCost)) {
      throw clientValidationError(`details[${index}].unitCost debe ser un número.`);
    }

    if (
      candidate.price !== undefined &&
      (typeof candidate.price !== 'number' || Number.isNaN(candidate.price))
    ) {
      throw clientValidationError(`details[${index}].price debe ser un número.`);
    }

    if (
      candidate.wholesalePrice !== undefined &&
      (typeof candidate.wholesalePrice !== 'number' || Number.isNaN(candidate.wholesalePrice))
    ) {
      throw clientValidationError(`details[${index}].wholesalePrice debe ser un número.`);
    }

    if (
      candidate.idInternalLocation !== undefined &&
      (typeof candidate.idInternalLocation !== 'string' ||
        !uuidPattern.test(candidate.idInternalLocation))
    ) {
      throw clientValidationError(`details[${index}].idInternalLocation debe ser un uuid válido.`);
    }

    if (candidate.batchCode !== undefined && typeof candidate.batchCode !== 'string') {
      throw clientValidationError(`details[${index}].batchCode debe ser texto.`);
    }

    if (
      candidate.expirationDate !== undefined &&
      typeof candidate.expirationDate !== 'string'
    ) {
      throw clientValidationError(`details[${index}].expirationDate debe ser una fecha.`);
    }
  });
}

/** Builds the `p_details` jsonb payload from the validated DTO array. */
function buildPurchaseReceiptDetailsPayload(details: PurchaseReceiptDetailInput[]): string {
  return JSON.stringify(
    details.map((item) => ({
      id_product: item.idProduct,
      quantity_received: item.quantityReceived,
      unit_cost: item.unitCost,
      price: item.price ?? null,
      wholesale_price: item.wholesalePrice ?? null,
      id_internal_location: item.idInternalLocation ?? null,
      batch_code: item.batchCode ?? null,
      expiration_date: item.expirationDate ?? null,
    })),
  );
}

/** `fn_get_purchase_receipt_by_id_full` RETURNS json (single object) — read via `rows[0].result`. */
export async function getPurchaseReceiptByIdFull(
  idPurchaseReceipt: string,
): Promise<PurchaseReceiptFull> {
  const rows = await query<QueryRow<PurchaseReceiptFull>>(
    'SELECT inventory.fn_get_purchase_receipt_by_id_full($1) AS result',
    [idPurchaseReceipt],
  );
  return rows[0].result;
}

/** `fn_get_purchase_receipts_by_order` RETURNS TABLE — read via the full `rows` array. */
export async function getPurchaseReceiptsByOrder(
  idPurchaseOrder: string,
): Promise<FnGetPurchaseReceiptsByOrderRow[]> {
  return query<FnGetPurchaseReceiptsByOrderRow>(
    'SELECT * FROM inventory.fn_get_purchase_receipts_by_order($1)',
    [idPurchaseOrder],
  );
}

/**
 * `ps_create_purchase_receipt` RETURNS TABLE (single summary row) — read
 * via `rows[0]`. `details` is validated client-side (see
 * `validatePurchaseReceiptDetails` above) and serialized to a
 * jsonb-compatible JSON string before being passed as `$4`, same "`pg`
 * sends a JS string as `text`, Postgres implicitly casts it to `jsonb`"
 * convention as `purchaseOrders.service.ts#createPurchaseOrder`. `idUser`
 * is passed in separately (sourced from `req.auth.idUser` by the
 * controller, never from the DTO body — see
 * `purchaseReceipts.dto.ts#CreatePurchaseReceiptDto` header).
 */
export async function createPurchaseReceipt(
  idPurchaseOrder: string,
  dto: CreatePurchaseReceiptDto,
  idUser: string,
): Promise<PsCreatePurchaseReceiptRow> {
  validatePurchaseReceiptDetails(dto.details);
  const detailsPayload = buildPurchaseReceiptDetailsPayload(dto.details);

  const rows = await query<PsCreatePurchaseReceiptRow>(
    'SELECT * FROM inventory.ps_create_purchase_receipt($1, $2, $3, $4, $5, $6)',
    [
      idPurchaseOrder,
      dto.receiptDate,
      idUser,
      detailsPayload,
      dto.supplierInvoice ?? null,
      dto.observations ?? null,
    ],
  );
  return rows[0];
}
