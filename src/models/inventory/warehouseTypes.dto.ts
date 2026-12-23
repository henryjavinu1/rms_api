import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

/**
 * WAREHOUSE TYPES catalog [RMS Módulo 7]. Maps 4 of the 12
 * `inventory.*warehouse*`/`*internal_location*` functions from
 * `database/functions/03_inventory.sql` (lines 994-1041) —
 * inventory-module, phase 4/9 of the rms_api plan, eighth PR
 * (08-warehouses). A small reference catalog consumed by `warehouses`
 * (every warehouse requires an `id_warehouse_type`), mirroring the
 * `units`/`categories` catalog-table shape from PR-02/PR-03.
 */

/** Query-param filters for `inventory.fn_get_warehouse_types(p_name DEFAULT NULL, p_is_active DEFAULT NULL)`. */
export class GetWarehouseTypesFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';
}

/** Maps `inventory.ps_create_warehouse_type(p_name, p_description DEFAULT NULL)`. `name` is SQL-required. */
export class CreateWarehouseTypeDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;
}

/**
 * Maps `inventory.ps_update_warehouse_type(p_id, p_name DEFAULT NULL,
 * p_description DEFAULT NULL, p_is_active DEFAULT NULL)`. All fields
 * optional (partial update, SQL-side COALESCE/NULLIF keeps existing
 * values). `isActive` follows the established string-boolean body
 * convention (coerced to a real boolean in the service layer).
 */
export class UpdateWarehouseTypeDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
