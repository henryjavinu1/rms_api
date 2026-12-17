import { IsBoolean, IsIn, IsNumber, IsOptional, IsPositive, IsString, IsUUID } from 'class-validator';

/**
 * UNITS + UNIT_CONVERSIONS. Maps the 8 `inventory.*` unit functions from
 * `database/functions/03_inventory.sql` (lines 147-280) — inventory-module,
 * phase 4/9 of the rms_api plan, second PR (02-units). Same conventions
 * consolidated during security-module (design #568, summary #587) and
 * reconfirmed in PR-01 branch (summary #592): string-shaped query DTOs (no
 * `@Type()`, no `reflect-metadata` in this repo), coercion done in the
 * service layer.
 *
 * Unit conversions (`fn_get_unit_conversions`/`ps_create_unit_conversion`/
 * `ps_delete_unit_conversion`) are kept in this same file/module set rather
 * than split into their own `unit-conversions.*` files: they are only 3
 * small functions, strictly 1:1 related to units (every conversion row
 * references exactly two `id_unit` FKs), and the routes they expose nest
 * under `/units/conversions` — same single-file-per-closely-related-group
 * judgment already used in config-module for printers/stations.
 */

/**
 * Query-param filters for `inventory.fn_get_units_filters`. Bound via
 * validateQueryDto against req.query — GET / has no body.
 */
export class GetUnitsFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(['UNIDAD', 'PESO', 'VOLUMEN', 'unidad', 'peso', 'volumen'])
  type?: string;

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
 * Maps `inventory.ps_create_unit(p_name, p_abbreviation,
 * p_type DEFAULT NULL, p_description DEFAULT NULL)`. `name`/`abbreviation`
 * are SQL-required (RAISE EXCEPTION if blank); mirrored here with required
 * decorators for a faster 400 without a round-trip to Postgres. `type`, when
 * provided, is SQL-checked against `UNIDAD`/`PESO`/`VOLUMEN` (case-insensitive
 * — the SQL does `UPPER(p_type)`); mirrored client-side with the same
 * allowlist, case-insensitive, to match.
 */
export class CreateUnitDto {
  @IsString()
  name!: string;

  @IsString()
  abbreviation!: string;

  @IsOptional()
  @IsIn(['UNIDAD', 'PESO', 'VOLUMEN', 'unidad', 'peso', 'volumen'])
  type?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

/**
 * Maps `inventory.ps_update_unit(p_id_unit, p_name DEFAULT NULL,
 * p_abbreviation DEFAULT NULL, p_type DEFAULT NULL,
 * p_description DEFAULT NULL, p_is_active DEFAULT NULL)`. All fields
 * optional (partial update, SQL-side COALESCE/NULLIF keeps existing
 * values).
 */
export class UpdateUnitDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  abbreviation?: string;

  @IsOptional()
  @IsIn(['UNIDAD', 'PESO', 'VOLUMEN', 'unidad', 'peso', 'volumen'])
  type?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Query-param filter for `inventory.fn_get_unit_conversions(p_unit DEFAULT
 * NULL)`. `p_unit` is optional in SQL (NULL lists every conversion); exposed
 * as an optional `unit` query param on `GET /units/conversions` rather than
 * a required path segment, mirroring the SQL's own optional-filter shape.
 */
export class GetUnitConversionsFiltersDto {
  @IsOptional()
  @IsUUID()
  unit?: string;
}

/**
 * Maps `inventory.ps_create_unit_conversion(p_from_unit, p_to_unit,
 * p_factor)`. All three are SQL-required (RAISE EXCEPTION on null/invalid
 * factor, same-unit, missing unit, or duplicate pair); mirrored here with
 * required decorators. `factor` must be a positive number (SQL rejects
 * `<= 0`).
 */
export class CreateUnitConversionDto {
  @IsUUID()
  fromUnit!: string;

  @IsUUID()
  toUnit!: string;

  @IsNumber()
  @IsPositive()
  factor!: number;
}
