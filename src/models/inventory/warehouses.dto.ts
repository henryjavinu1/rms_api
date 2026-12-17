import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * WAREHOUSES [RMS Módulo 7]. Maps 4 of the 12 `inventory.*warehouse*`/
 * `*internal_location*` functions from `database/functions/03_inventory.sql`
 * (lines 1043-1107) — inventory-module, phase 4/9 of the rms_api plan,
 * eighth PR (08-warehouses). A warehouse references `id_branch` +
 * `id_warehouse_type`, and `ps_create_warehouse` additionally auto-creates
 * a default-holding `internal_location` row as a side effect (not exposed
 * here — `internal_locations` has its own file/routes for reads and the
 * non-default rows).
 */

/**
 * Query-param filters for `inventory.fn_get_warehouses_filters(p_id_branch
 * DEFAULT NULL, p_name DEFAULT NULL, p_is_active DEFAULT NULL, p_limit
 * DEFAULT 20, p_page DEFAULT 1)`.
 */
export class GetWarehousesFiltersDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `inventory.ps_create_warehouse(p_id_branch, p_id_warehouse_type,
 * p_name, p_capacity DEFAULT NULL, p_description DEFAULT NULL)`.
 * `idBranch`/`idWarehouseType`/`name` are SQL-required (RAISE EXCEPTION if
 * blank/missing or the referenced branch/warehouse-type doesn't exist);
 * mirrored here with required decorators for a faster 400 without a
 * round-trip to Postgres. Existence of `idBranch`/`idWarehouseType` is
 * left to the SQL-side `EXISTS` check, no dedicated client-side lookup.
 */
export class CreateWarehouseDto {
  @IsUUID()
  idBranch!: string;

  @IsUUID()
  idWarehouseType!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsNumber()
  capacity?: number;

  @IsOptional()
  @IsString()
  description?: string;
}

/**
 * Maps `inventory.ps_update_warehouse(p_id, p_name DEFAULT NULL, p_capacity
 * DEFAULT NULL, p_description DEFAULT NULL, p_is_active DEFAULT NULL)`.
 * All fields optional (partial update, SQL-side COALESCE/NULLIF keeps
 * existing values). Note `id_branch`/`id_warehouse_type` are NOT
 * updatable — the SQL function has no params for either.
 */
export class UpdateWarehouseDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  capacity?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
