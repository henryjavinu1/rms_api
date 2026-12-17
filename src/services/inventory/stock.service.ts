import { query } from '@/helpers/db.helper';
import {
  CreateManualMovementDto,
  GetKardexFiltersDto,
  GetKardexTotalsDto,
  ManualMovementDetailInput,
  PostStockMovementDto,
} from '@/models/inventory/stock.dto';

/** One `by_location` entry inside `fn_get_product_stock_detail`'s json result. */
export interface ProductStockByLocation {
  id_warehouse: string;
  id_internal_location: string;
  quantity: number;
  minimum_stock: number;
}

/** `inventory.fn_get_product_stock_detail` RETURNS json (single object). */
export interface ProductStockDetail {
  id_product: string;
  name: string;
  total_quantity: number;
  minimum_stock: number;
  indicator: 'ROJO' | 'AMARILLO' | 'VERDE';
  by_location: ProductStockByLocation[];
}

/** `inventory.fn_get_stock_summary_counters` RETURNS TABLE (single summary row). */
export interface StockSummaryCountersRow {
  total_products: string;
  low_stock_count: string;
  out_of_stock_count: string;
}

/** Row shape returned by `inventory.fn_get_kardex_filters` (RETURNS TABLE). */
export interface FnGetKardexFiltersRow {
  id_inventory_movement: string;
  inventory_movements_code: string;
  type: string;
  direction: 'IN' | 'OUT';
  quantity: number;
  unit_cost: number | null;
  total_cost: number | null;
  references_inv: string | null;
  status: string;
  created_at: string;
  total_count: string;
}

/** `inventory.fn_get_kardex_totals` RETURNS TABLE (single summary row). */
export interface FnGetKardexTotalsRow {
  total_in: number;
  total_out: number;
  ending_stock: number;
}

/** `inventory.ps_post_stock_movement` RETURNS TABLE (single summary row). */
export interface PsPostStockMovementRow {
  o_id_inventory_movement: string;
  o_resulting_stock: number;
  o_is_negative: boolean;
}

/** `inventory.ps_create_manual_movement` RETURNS TABLE (single summary row). */
export interface PsCreateManualMovementRow {
  o_document_number: string;
  o_lines_count: number;
}

/** `inventory.ps_void_manual_movement` RETURNS TABLE (single summary row). */
export interface PsVoidManualMovementRow {
  o_id_inventory_movement: string;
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
 * (see `stock.controller.ts#handleError`) is reused here for client-side
 * `details` shape errors raised before ever reaching Postgres — one single
 * error-to-400 path for the whole manual-movement flow instead of two. Same
 * pattern as `recipes.service.ts#clientValidationError`.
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
 * `recipes.service.ts#validateRecipeItems` — existence of `idProduct` and
 * the default-holding-location lookup are left to `ps_post_stock_movement`
 * itself, not duplicated here.
 */
function validateManualMovementDetails(
  details: unknown,
): asserts details is ManualMovementDetailInput[] {
  if (!Array.isArray(details) || details.length === 0) {
    throw clientValidationError('Debe incluir al menos un producto.');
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

    if (typeof candidate.quantity !== 'number' || Number.isNaN(candidate.quantity)) {
      throw clientValidationError(`details[${index}].quantity debe ser un número.`);
    }

    if (
      candidate.unitCost !== undefined &&
      (typeof candidate.unitCost !== 'number' || Number.isNaN(candidate.unitCost))
    ) {
      throw clientValidationError(`details[${index}].unitCost debe ser un número.`);
    }
  });
}

/** Builds the `p_details` jsonb payload from the validated DTO array. */
function buildManualMovementDetailsPayload(details: ManualMovementDetailInput[]): string {
  return JSON.stringify(
    details.map((item) => ({
      id_product: item.idProduct,
      quantity: item.quantity,
      unit_cost: item.unitCost ?? null,
    })),
  );
}

/** `fn_get_product_stock_detail` RETURNS json (single object) — read via `rows[0].result`. */
export async function getProductStockDetail(idProduct: string): Promise<ProductStockDetail> {
  const rows = await query<QueryRow<ProductStockDetail>>(
    'SELECT inventory.fn_get_product_stock_detail($1) AS result',
    [idProduct],
  );
  return rows[0].result;
}

/**
 * `fn_get_stock_summary_counters` RETURNS TABLE (single summary row,
 * `p_id_warehouse DEFAULT NULL`) — read via `rows[0]` directly.
 */
export async function getStockSummaryCounters(
  idWarehouse: string | undefined,
): Promise<StockSummaryCountersRow> {
  const rows = await query<StockSummaryCountersRow>(
    'SELECT * FROM inventory.fn_get_stock_summary_counters($1)',
    [idWarehouse ?? null],
  );
  return rows[0];
}

/** `fn_get_kardex_filters` RETURNS TABLE — read via the full `rows` array. */
export async function getKardexFilters(
  idProduct: string,
  dto: GetKardexFiltersDto,
): Promise<FnGetKardexFiltersRow[]> {
  return query<FnGetKardexFiltersRow>(
    'SELECT * FROM inventory.fn_get_kardex_filters($1, $2, $3, $4, $5, $6)',
    [
      idProduct,
      dto.idWarehouse ?? null,
      dto.dateFrom ?? null,
      dto.dateTo ?? null,
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `fn_get_kardex_totals` RETURNS TABLE (single summary row) — read via `rows[0]`. */
export async function getKardexTotals(
  idProduct: string,
  dto: GetKardexTotalsDto,
): Promise<FnGetKardexTotalsRow> {
  const rows = await query<FnGetKardexTotalsRow>(
    'SELECT * FROM inventory.fn_get_kardex_totals($1, $2, $3, $4)',
    [idProduct, dto.dateFrom ?? null, dto.dateTo ?? null, dto.idWarehouse ?? null],
  );
  return rows[0];
}

/**
 * `ps_post_stock_movement` RETURNS TABLE (single summary row) — read via
 * `rows[0]`. `idUser` is passed in separately (sourced from
 * `req.auth.idUser` by the controller, never from the DTO body — see
 * `stock.dto.ts#PostStockMovementDto` header).
 */
export async function postStockMovement(
  dto: PostStockMovementDto,
  idUser: string,
): Promise<PsPostStockMovementRow> {
  const rows = await query<PsPostStockMovementRow>(
    'SELECT * FROM inventory.ps_post_stock_movement($1, $2, $3, $4, $5, $6, $7, $8, $9)',
    [
      dto.idProduct,
      dto.idWarehouse,
      dto.quantity,
      dto.direction,
      dto.type,
      idUser,
      dto.referencesInv ?? null,
      dto.unitCost ?? null,
      dto.movementMotive ?? null,
    ],
  );
  return rows[0];
}

/**
 * `ps_create_manual_movement` RETURNS TABLE (single summary row) — read via
 * `rows[0]`. `details` is validated client-side (see
 * `validateManualMovementDetails` above) and serialized to a
 * jsonb-compatible JSON string before being passed as `$4`, same
 * "`pg` sends a JS string as `text`, Postgres implicitly casts it to
 * `jsonb`" convention as `recipes.service.ts#upsertRecipe`. `idUser` is
 * passed in separately (sourced from `req.auth.idUser` by the controller —
 * see `stock.dto.ts#CreateManualMovementDto` header).
 */
export async function createManualMovement(
  dto: CreateManualMovementDto,
  idUser: string,
): Promise<PsCreateManualMovementRow> {
  validateManualMovementDetails(dto.details);
  const detailsPayload = buildManualMovementDetailsPayload(dto.details);

  const rows = await query<PsCreateManualMovementRow>(
    'SELECT * FROM inventory.ps_create_manual_movement($1, $2, $3, $4, $5, $6)',
    [dto.direction, dto.type, dto.idWarehouse, idUser, detailsPayload, dto.observations ?? null],
  );
  return rows[0];
}

/**
 * `ps_void_manual_movement` RETURNS TABLE (single summary row) — read via
 * `rows[0]`. `idUser` is passed in separately (sourced from
 * `req.auth.idUser` by the controller — see
 * `stock.dto.ts#VoidManualMovementDto` header).
 */
export async function voidManualMovement(
  idInventoryMovement: string,
  reason: string,
  idUser: string,
): Promise<PsVoidManualMovementRow> {
  const rows = await query<PsVoidManualMovementRow>(
    'SELECT * FROM inventory.ps_void_manual_movement($1, $2, $3)',
    [idInventoryMovement, reason, idUser],
  );
  return rows[0];
}
