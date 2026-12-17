import { query } from '@/helpers/db.helper';
import {
  ChangePurchaseOrderStatusDto,
  CreatePurchaseOrderDto,
  GetPurchaseOrdersFiltersDto,
  PurchaseOrderDetailInput,
} from '@/models/inventory/purchaseOrders.dto';

/** `inventory.fn_get_purchase_order_by_id_full` RETURNS json (single object). */
export interface PurchaseOrderFull {
  id_purchase_order: string;
  purchase_order_number: string;
  id_supplier: string;
  supplier_name: string;
  id_warehouse: string;
  order_date: string;
  expected_date: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  status: string;
  observations: string | null;
  details: Array<{
    id_purchase_order_detail: string;
    id_product: string;
    product_name: string;
    quantity_ordered: number;
    quantity_received: number;
    unit_cost: number;
    total_amount: number;
  }>;
}

/** Row shape returned by `inventory.fn_get_purchase_orders_filters` (RETURNS TABLE). */
export interface FnGetPurchaseOrdersFiltersRow {
  id_purchase_order: string;
  purchase_order_number: string;
  supplier_name: string;
  order_date: string;
  total_amount: number;
  status: string;
  total_count: string;
}

/** `inventory.ps_create_purchase_order` RETURNS TABLE (single summary row). */
export interface PsCreatePurchaseOrderRow {
  o_id_purchase_order: string;
  o_purchase_order_number: string;
}

/** `inventory.ps_change_purchase_order_status` RETURNS TABLE (single summary row). */
export interface PsChangePurchaseOrderStatusRow {
  o_id_purchase_order: string;
  o_status: string;
}

interface QueryRow<T> {
  result: T;
}

interface ClientValidationError extends Error {
  code?: string;
}

/**
 * Same `RAISE EXCEPTION` → SQLSTATE P0001 → 400 convention used module-wide
 * (see `purchaseOrders.controller.ts#handleError`) is reused here for
 * client-side `details` shape errors raised before ever reaching Postgres —
 * same pattern as `physicalTake.service.ts#clientValidationError`.
 */
function clientValidationError(message: string): ClientValidationError {
  const err = new Error(message) as ClientValidationError;
  err.code = 'P0001';
  return err;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

/**
 * Validates the shape of each `p_details` jsonb element client-side before
 * it ever reaches Postgres. Same "fail fast with a 400-shaped error, defer
 * the deeper business rule to SQL" judgment as
 * `stock.service.ts#validateManualMovementDetails` — existence of
 * `idProduct` is left to `ps_create_purchase_order` itself, not duplicated
 * here.
 */
function validatePurchaseOrderDetails(
  details: unknown,
): asserts details is PurchaseOrderDetailInput[] {
  if (!Array.isArray(details) || details.length === 0) {
    throw clientValidationError('Debe incluir al menos un producto en la orden.');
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
      typeof candidate.quantityOrdered !== 'number' ||
      Number.isNaN(candidate.quantityOrdered)
    ) {
      throw clientValidationError(`details[${index}].quantityOrdered debe ser un número.`);
    }

    if (typeof candidate.unitCost !== 'number' || Number.isNaN(candidate.unitCost)) {
      throw clientValidationError(`details[${index}].unitCost debe ser un número.`);
    }

    if (
      candidate.discountAmount !== undefined &&
      (typeof candidate.discountAmount !== 'number' || Number.isNaN(candidate.discountAmount))
    ) {
      throw clientValidationError(`details[${index}].discountAmount debe ser un número.`);
    }

    if (
      candidate.taxAmount !== undefined &&
      (typeof candidate.taxAmount !== 'number' || Number.isNaN(candidate.taxAmount))
    ) {
      throw clientValidationError(`details[${index}].taxAmount debe ser un número.`);
    }
  });
}

/** Builds the `p_details` jsonb payload from the validated DTO array. */
function buildPurchaseOrderDetailsPayload(details: PurchaseOrderDetailInput[]): string {
  return JSON.stringify(
    details.map((item) => ({
      id_product: item.idProduct,
      quantity_ordered: item.quantityOrdered,
      unit_cost: item.unitCost,
      discount_amount: item.discountAmount ?? null,
      tax_amount: item.taxAmount ?? null,
    })),
  );
}

/** `fn_get_purchase_order_by_id_full` RETURNS json (single object) — read via `rows[0].result`. */
export async function getPurchaseOrderByIdFull(
  idPurchaseOrder: string,
): Promise<PurchaseOrderFull> {
  const rows = await query<QueryRow<PurchaseOrderFull>>(
    'SELECT inventory.fn_get_purchase_order_by_id_full($1) AS result',
    [idPurchaseOrder],
  );
  return rows[0].result;
}

/** `fn_get_purchase_orders_filters` RETURNS TABLE — read via the full `rows` array. */
export async function getPurchaseOrdersFilters(
  dto: GetPurchaseOrdersFiltersDto,
): Promise<FnGetPurchaseOrdersFiltersRow[]> {
  return query<FnGetPurchaseOrdersFiltersRow>(
    'SELECT * FROM inventory.fn_get_purchase_orders_filters($1, $2, $3, $4, $5, $6)',
    [
      dto.idSupplier ?? null,
      dto.status ?? null,
      dto.dateFrom ?? null,
      dto.dateTo ?? null,
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/**
 * `ps_create_purchase_order` RETURNS TABLE (single summary row) — read via
 * `rows[0]`. `details` is validated client-side (see
 * `validatePurchaseOrderDetails` above) and serialized to a
 * jsonb-compatible JSON string before being passed as `$5`, same "`pg`
 * sends a JS string as `text`, Postgres implicitly casts it to `jsonb`"
 * convention as `stock.service.ts#createManualMovement`.
 */
export async function createPurchaseOrder(
  dto: CreatePurchaseOrderDto,
): Promise<PsCreatePurchaseOrderRow> {
  validatePurchaseOrderDetails(dto.details);
  const detailsPayload = buildPurchaseOrderDetailsPayload(dto.details);

  const rows = await query<PsCreatePurchaseOrderRow>(
    'SELECT * FROM inventory.ps_create_purchase_order($1, $2, $3, $4, $5, $6)',
    [
      dto.idSupplier,
      dto.idWarehouse,
      dto.orderDate,
      dto.expectedDate,
      detailsPayload,
      dto.observations ?? null,
    ],
  );
  return rows[0];
}

/**
 * `ps_change_purchase_order_status` RETURNS TABLE (single summary row) —
 * read via `rows[0]`.
 */
export async function changePurchaseOrderStatus(
  idPurchaseOrder: string,
  dto: ChangePurchaseOrderStatusDto,
): Promise<PsChangePurchaseOrderStatusRow> {
  const rows = await query<PsChangePurchaseOrderStatusRow>(
    'SELECT * FROM inventory.ps_change_purchase_order_status($1, $2, $3)',
    [idPurchaseOrder, dto.newStatus, dto.statusReason ?? null],
  );
  return rows[0];
}
