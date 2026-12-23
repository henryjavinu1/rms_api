import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * INTERNAL LOCATIONS [RMS Módulo 7]. Maps 4 of the 12
 * `inventory.*warehouse*`/`*internal_location*` functions from
 * `database/functions/03_inventory.sql` (lines 1109-1156) —
 * inventory-module, phase 4/9 of the rms_api plan, eighth PR
 * (08-warehouses). Locations within a warehouse (e.g. "General",
 * "Cava", "Refrigerador 1"); every warehouse gets a default-holding
 * location auto-created by `ps_create_warehouse` (see
 * `warehouses.service.ts`), which `ps_delete_internal_location` then
 * explicitly protects from deletion.
 */

/**
 * Query-param filters for `inventory.fn_get_internal_locations
 * (p_id_warehouse DEFAULT NULL, p_is_active DEFAULT NULL)`. Both params
 * are SQL-optional — confirmed from the actual signature, not assumed —
 * so `idWarehouse` is a plain optional filter here rather than a required
 * route param; a flat `/internal-locations?idWarehouse=...` route mirrors
 * the function's real shape (same "route mirrors params" judgment used
 * throughout PR-01..07).
 */
export class GetInternalLocationsFiltersDto {
  @IsOptional()
  @IsUUID()
  idWarehouse?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';
}

/**
 * Maps `inventory.ps_create_internal_location(p_id_warehouse, p_name,
 * p_code, p_capacity DEFAULT NULL, p_description DEFAULT NULL)`.
 * `idWarehouse`/`name`/`code` are SQL-required (RAISE EXCEPTION if the
 * referenced warehouse doesn't exist; `name`/`code` fail on the `NOT
 * NULL`/unique DB constraints since the function itself has no explicit
 * blank-check for either — mirrored here with required decorators
 * regardless for a faster 400 without a round-trip to Postgres).
 */
export class CreateInternalLocationDto {
  @IsUUID()
  idWarehouse!: string;

  @IsString()
  name!: string;

  @IsString()
  code!: string;

  @IsOptional()
  @IsNumber()
  capacity?: number;

  @IsOptional()
  @IsString()
  description?: string;
}

/**
 * Maps `inventory.ps_update_internal_location(p_id, p_name DEFAULT NULL,
 * p_code DEFAULT NULL, p_capacity DEFAULT NULL, p_is_active DEFAULT NULL,
 * p_description DEFAULT NULL)`. All fields optional (partial update,
 * SQL-side COALESCE/NULLIF keeps existing values). `id_warehouse` is NOT
 * updatable — the SQL function has no param for it (a location cannot be
 * moved to another warehouse).
 */
export class UpdateInternalLocationDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsNumber()
  capacity?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  description?: string;
}
