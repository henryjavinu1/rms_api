import { IsISO8601, IsOptional, IsString } from 'class-validator';

/**
 * PURCHASE RECEIPTS [RMS Módulo 17, sección 20.5-20.6]. Maps 3
 * `inventory.*` functions from `database/functions/03_inventory.sql`
 * (lines 1776-1891) — inventory-module, phase 4/9 of the rms_api plan,
 * thirteenth and final PR (13-purchase-orders-receipts).
 *
 * `fn_get_purchase_receipt_by_id_full` and `fn_get_purchase_receipts_by_order`
 * are read-only lookups keyed only by path params (`idPurchaseReceipt` /
 * `idPurchaseOrder`) — no DTO needed for either.
 */

/**
 * A single receipt line inside `ps_create_purchase_receipt`'s `p_details`
 * jsonb array. Confirmed against the function body (lines 1811-1846): each
 * element is read as `v_item->>'id_product'` (cast to uuid),
 * `v_item->>'quantity_received'` and `v_item->>'unit_cost'` (both cast to
 * numeric, `COALESCE(..., 0)` so technically optional SQL-side but modeled
 * as required here — a zero-quantity line fails the SQL's own `IF
 * v_quantity <= 0` guard anyway), plus optional `v_item->>'price'` /
 * `v_item->>'wholesale_price'` (`NULLIF(...,'')::NUMERIC`),
 * `v_item->>'id_internal_location'` (`NULLIF(...,'')::UUID`, defaults to
 * the warehouse's default-holding location when absent), and
 * `v_item->>'batch_code'` / `v_item->>'expiration_date'`
 * (conditionally required by the SQL itself when the product has
 * `manage_batches = TRUE` / is perishable — not re-validated client-side,
 * same "defer the deeper business rule to SQL" judgment as
 * `physicalTake.service.ts#validatePhysicalCountDetails`). Validated
 * manually in the service layer before being JSON-stringified — same "no
 * `@ValidateNested`, no `reflect-metadata`" convention as every other
 * `p_details` jsonb DTO in this module.
 */
export interface PurchaseReceiptDetailInput {
  idProduct: string;
  quantityReceived: number;
  unitCost: number;
  price?: number;
  wholesalePrice?: number;
  idInternalLocation?: string;
  batchCode?: string;
  expirationDate?: string;
}

/**
 * Maps `inventory.ps_create_purchase_receipt(p_id_purchase_order,
 * p_receipt_date, p_id_user, p_details jsonb, p_supplier_invoice DEFAULT
 * NULL, p_observations DEFAULT NULL)`. `idPurchaseOrder` travels via the
 * route param (`POST /purchase-orders/:idPurchaseOrder/receipts`), not
 * here. `details` is SQL-required (RAISE EXCEPTION if null/empty); kept
 * optional here so the client-side validator produces the 400 instead of
 * letting an empty/undefined array reach Postgres.
 *
 * `idUser` is INTENTIONALLY NOT a field on this DTO — see
 * `purchaseReceipts.controller.ts#create` header for why it's taken from
 * `req.auth.idUser` instead of the body.
 */
export class CreatePurchaseReceiptDto {
  @IsISO8601()
  receiptDate!: string;

  @IsOptional()
  details?: PurchaseReceiptDetailInput[];

  @IsOptional()
  @IsString()
  supplierInvoice?: string;

  @IsOptional()
  @IsString()
  observations?: string;
}
