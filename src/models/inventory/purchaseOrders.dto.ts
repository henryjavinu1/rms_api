import { IsIn, IsISO8601, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * PURCHASE ORDERS [RMS Módulo 17, sección 20.5]. Maps 4 `inventory.*`
 * functions from `database/functions/03_inventory.sql` (lines 1650-1772) —
 * inventory-module, phase 4/9 of the rms_api plan, thirteenth and final PR
 * (13-purchase-orders-receipts).
 *
 * `fn_get_purchase_order_by_id_full` is a read-only lookup keyed only by
 * `idPurchaseOrder` (path param) — no DTO needed.
 */

/**
 * Query-param filters for `inventory.fn_get_purchase_orders_filters(
 * p_id_supplier DEFAULT NULL, p_status DEFAULT NULL, p_date_from DEFAULT
 * NULL, p_date_to DEFAULT NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`.
 */
export class GetPurchaseOrdersFiltersDto {
  @IsOptional()
  @IsUUID()
  idSupplier?: string;

  @IsOptional()
  @IsString()
  status?: string;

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
 * A single order line inside `ps_create_purchase_order`'s `p_details`
 * jsonb array. Confirmed against the function body (lines 1730-1744): each
 * element is read as `v_item->>'id_product'` (cast to uuid),
 * `v_item->>'quantity_ordered'` and `v_item->>'unit_cost'` (both cast to
 * numeric, required — used directly without `NULLIF`/`COALESCE` guards for
 * the line-total math), with optional `v_item->>'discount_amount'` and
 * `v_item->>'tax_amount'` (both `COALESCE(..., 0)`). Validated manually in
 * the service layer before being JSON-stringified — same "no
 * `@ValidateNested`, no `reflect-metadata`" convention as
 * `physicalTake.dto.ts#PhysicalCountDetailInput`.
 */
export interface PurchaseOrderDetailInput {
  idProduct: string;
  quantityOrdered: number;
  unitCost: number;
  discountAmount?: number;
  taxAmount?: number;
}

/**
 * Maps `inventory.ps_create_purchase_order(p_id_supplier, p_id_warehouse,
 * p_order_date, p_expected_date, p_details jsonb, p_observations DEFAULT
 * NULL)`. `details` is SQL-required (RAISE EXCEPTION if null/empty);
 * kept optional here so the client-side validator (same "fail fast"
 * judgment as `stock.service.ts#validateManualMovementDetails`) produces
 * the 400 instead of letting an empty/undefined array reach Postgres.
 */
export class CreatePurchaseOrderDto {
  @IsUUID()
  idSupplier!: string;

  @IsUUID()
  idWarehouse!: string;

  @IsISO8601()
  orderDate!: string;

  @IsISO8601()
  expectedDate!: string;

  @IsOptional()
  details?: PurchaseOrderDetailInput[];

  @IsOptional()
  @IsString()
  observations?: string;
}

/**
 * Maps `inventory.ps_change_purchase_order_status(p_id_purchase_order,
 * p_new_status, p_status_reason DEFAULT NULL)`. `idPurchaseOrder` travels
 * via the route param (`PATCH /:id/status`), not here. `newStatus` is
 * constrained to the SQL's own allowed set (`IF UPPER(p_new_status) NOT IN
 * (...)`), mirrored here for a faster 400 — same convention as
 * `stock.dto.ts#CreateManualMovementDto`'s `type` field.
 */
export class ChangePurchaseOrderStatusDto {
  @IsIn(['DRAFT', 'PENDIENTE', 'PARCIAL', 'RECIBIDA', 'CANCELADA'])
  newStatus!: 'DRAFT' | 'PENDIENTE' | 'PARCIAL' | 'RECIBIDA' | 'CANCELADA';

  @IsOptional()
  @IsString()
  statusReason?: string;
}
