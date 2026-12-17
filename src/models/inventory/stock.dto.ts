import { IsIn, IsISO8601, IsOptional, IsPositive, IsString, IsUUID } from 'class-validator';

/**
 * STOCK / KARDEX / MOVEMENTS [RMS Módulo 7]. Maps 7 `inventory.*` functions
 * from `database/functions/03_inventory.sql` (lines 1163-1354) —
 * inventory-module, phase 4/9 of the rms_api plan, ninth PR
 * (09-stock-kardex). All 7 functions revolve around the same concept
 * (current stock snapshot + the movement ledger that produces it), grouped
 * here into a single file pair/router mounted at `/inventory/stock` rather
 * than split per concept, since none of them has enough surface on its own
 * to justify a dedicated file (same "group small, tightly-related
 * concepts" judgment already used for recipes in PR-06).
 *
 * `fn_get_product_stock_detail` is a read-only lookup keyed only by
 * `idProduct` (path param) — no DTO needed. `fn_get_stock_summary_counters`
 * takes a single optional query filter — no DTO class needed either, the
 * controller reads `req.query.idWarehouse` directly (same minimal-DTO
 * judgment as other single-optional-param reads in this module, see
 * `recipes.controller.ts#getUsage`).
 */

/**
 * Query-param filters for `inventory.fn_get_kardex_filters(p_id_product,
 * p_id_warehouse DEFAULT NULL, p_date_from DEFAULT NULL, p_date_to DEFAULT
 * NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`. `idProduct` travels via the
 * route param (`GET /kardex/:idProduct`), not here — this DTO only covers
 * the SQL-optional filters.
 */
export class GetKardexFiltersDto {
  @IsOptional()
  @IsUUID()
  idWarehouse?: string;

  @IsOptional()
  @IsISO8601()
  dateFrom?: string;

  @IsOptional()
  @IsISO8601()
  dateTo?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Query-param filters for `inventory.fn_get_kardex_totals(p_id_product,
 * p_date_from DEFAULT NULL, p_date_to DEFAULT NULL, p_id_warehouse DEFAULT
 * NULL)`. Same shape as `GetKardexFiltersDto` minus pagination — kept as a
 * separate class since the two functions have different optional-param
 * sets and this mirrors each function's own signature rather than reusing
 * one DTO for both.
 */
export class GetKardexTotalsDto {
  @IsOptional()
  @IsISO8601()
  dateFrom?: string;

  @IsOptional()
  @IsISO8601()
  dateTo?: string;

  @IsOptional()
  @IsUUID()
  idWarehouse?: string;
}

/**
 * Maps `inventory.ps_post_stock_movement(p_id_product, p_id_warehouse,
 * p_quantity, p_direction, p_type, p_id_user, p_references_inv DEFAULT
 * NULL, p_unit_cost DEFAULT NULL, p_movement_motive DEFAULT NULL)` — the
 * generic single-product stock movement primitive used internally by sales
 * (auto-deduction) and by `ps_create_manual_movement` below. Exposed here
 * as a direct POST for completeness/admin use (e.g. a correction outside
 * the manual-movement reasons).
 *
 * `idUser` is INTENTIONALLY NOT a field on this DTO — see
 * `stock.controller.ts#postMovement` header for why it's taken from
 * `req.auth.idUser` instead of the body.
 */
export class PostStockMovementDto {
  @IsUUID()
  idProduct!: string;

  @IsUUID()
  idWarehouse!: string;

  @IsPositive()
  quantity!: number;

  @IsIn(['IN', 'OUT'])
  direction!: 'IN' | 'OUT';

  @IsString()
  type!: string;

  @IsOptional()
  @IsString()
  referencesInv?: string;

  @IsOptional()
  unitCost?: number;

  @IsOptional()
  @IsString()
  movementMotive?: string;
}

/**
 * A single product line inside `ps_create_manual_movement`'s `p_details`
 * jsonb array. Confirmed against the function body (lines 1317-1323): each
 * element is read as `v_item->>'id_product'` (cast to uuid) and
 * `v_item->>'quantity'` (cast to double precision), with an optional
 * `v_item->>'unit_cost'` (`NULLIF(..., '')::NUMERIC`, so blank/absent is
 * fine). Validated manually in the service layer before being
 * JSON-stringified — same "no `@ValidateNested`, no `reflect-metadata`"
 * convention as `recipes.dto.ts#RecipeItemInput`.
 */
export interface ManualMovementDetailInput {
  idProduct: string;
  quantity: number;
  unitCost?: number;
}

/**
 * Maps `inventory.ps_create_manual_movement(p_direction, p_type,
 * p_id_warehouse, p_id_user, p_details jsonb, p_observations DEFAULT
 * NULL)`. `idWarehouse`/`direction`/`type`/`details` are all SQL-required
 * (RAISE EXCEPTION if invalid/empty); mirrored here with required
 * decorators for a faster 400. `type` is constrained to the SQL's allowed
 * set (`AJUSTE`, `MERMA`, `CONSUMO_PERSONAL`) client-side too, matching the
 * function's own `IF p_type NOT IN (...)` guard.
 *
 * `idUser` is INTENTIONALLY NOT a field on this DTO — see
 * `stock.controller.ts#createManualMovement` header for why it's taken
 * from `req.auth.idUser` instead of the body.
 */
export class CreateManualMovementDto {
  @IsIn(['IN', 'OUT'])
  direction!: 'IN' | 'OUT';

  @IsIn(['AJUSTE', 'MERMA', 'CONSUMO_PERSONAL'])
  type!: 'AJUSTE' | 'MERMA' | 'CONSUMO_PERSONAL';

  @IsUUID()
  idWarehouse!: string;

  @IsOptional()
  details?: ManualMovementDetailInput[];

  @IsOptional()
  @IsString()
  observations?: string;
}

/**
 * Maps `inventory.ps_void_manual_movement(p_id_inventory_movement,
 * p_reason, p_id_user)`. `idInventoryMovement` travels via the route param
 * (`POST /movements/:idMovement/void`), not here. `reason` is SQL-required
 * (RAISE EXCEPTION if blank).
 *
 * `idUser` is INTENTIONALLY NOT a field on this DTO — see
 * `stock.controller.ts#voidManualMovement` header for why it's taken from
 * `req.auth.idUser` instead of the body.
 */
export class VoidManualMovementDto {
  @IsString()
  reason!: string;
}
