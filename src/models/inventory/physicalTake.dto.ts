import { IsISO8601, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * PHYSICAL TAKE (toma física) [RMS Módulo 7]. Maps 4 `inventory.*` functions
 * from `database/functions/03_inventory.sql` (lines 1360-1453) —
 * inventory-module, phase 4/9 of the rms_api plan, tenth PR
 * (10-physical-take). Single file pair/router mounted at
 * `/inventory/physical-takes` — same "group small, tightly-related
 * concepts" judgment already used for stock/kardex in PR-09.
 *
 * `fn_get_physical_take_products` is a read-only lookup keyed only by
 * `idPhysicalTake` (path param) — no DTO needed.
 */

/**
 * Maps `inventory.ps_create_physical_take(p_id_branch, p_id_warehouse,
 * p_name, p_start_date, p_id_user, p_id_location DEFAULT NULL,
 * p_descriptions DEFAULT NULL)`.
 *
 * `idUser` is INTENTIONALLY NOT a field on this DTO — see
 * `physicalTake.controller.ts#createPhysicalTake` header for why it's taken
 * from `req.auth.idUser` instead of the body.
 */
export class CreatePhysicalTakeDto {
  @IsUUID()
  idBranch!: string;

  @IsUUID()
  idWarehouse!: string;

  @IsString()
  name!: string;

  @IsISO8601()
  startDate!: string;

  @IsOptional()
  @IsUUID()
  idLocation?: string;

  @IsOptional()
  @IsString()
  descriptions?: string;
}

/**
 * A single product-count line inside `ps_register_physical_count`'s
 * `p_details` jsonb array. Confirmed against the function body (lines
 * 1406-1410): each element is read as `v_item->>'id_product'` (cast to
 * uuid), `v_item->>'id_location'` (`NULLIF(...,'')::UUID`, optional),
 * `v_item->>'counted_quantity'` (cast to double precision) and an optional
 * `v_item->>'observations'`. Validated manually in the service layer before
 * being JSON-stringified — same "no `@ValidateNested`, no
 * `reflect-metadata`" convention as `stock.dto.ts#ManualMovementDetailInput`.
 */
export interface PhysicalCountDetailInput {
  idProduct: string;
  idLocation?: string;
  countedQuantity: number;
  observations?: string;
}

/**
 * Maps `inventory.ps_register_physical_count(p_id_physical_take, p_id_user,
 * p_details jsonb)`. `idPhysicalTake` travels via the route param (`POST
 * /:id/count`), not here. `details` is SQL-required (iterated via
 * `jsonb_array_elements`, no rows registered if empty) — kept optional here
 * so the client-side validator (same "fail fast" judgment as
 * `stock.service.ts#validateManualMovementDetails`) produces the 400
 * instead of a silent no-op.
 *
 * `idUser` is INTENTIONALLY NOT a field on this DTO — see
 * `physicalTake.controller.ts#registerCount` header for why it's taken from
 * `req.auth.idUser` instead of the body.
 */
export class RegisterPhysicalCountDto {
  @IsOptional()
  details?: PhysicalCountDetailInput[];
}

/**
 * Maps `inventory.ps_close_physical_take(p_id_physical_take, p_id_user,
 * p_closing_observations DEFAULT NULL)`. `idPhysicalTake` travels via the
 * route param (`POST /:id/close`), not here.
 *
 * `idUser` is INTENTIONALLY NOT a field on this DTO — see
 * `physicalTake.controller.ts#closePhysicalTake` header for why it's taken
 * from `req.auth.idUser` instead of the body.
 */
export class ClosePhysicalTakeDto {
  @IsOptional()
  @IsString()
  closingObservations?: string;
}
