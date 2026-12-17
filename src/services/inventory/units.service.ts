import { query } from '@/helpers/db.helper';
import {
  CreateUnitConversionDto,
  CreateUnitDto,
  GetUnitConversionsFiltersDto,
  GetUnitsFiltersDto,
  UpdateUnitDto,
} from '@/models/inventory/units.dto';

/** Row shape returned by `inventory.fn_get_unit_by_id` (RETURNS TABLE). */
export interface FnGetUnitByIdRow {
  id_unit: string;
  name: string;
  abbreviation: string;
  description: string | null;
  type: string;
  is_active: boolean;
}

/** Row shape returned by `inventory.fn_get_units_filters` (RETURNS TABLE). */
export interface FnGetUnitsFiltersRow {
  id_unit: string;
  name: string;
  abbreviation: string;
  type: string;
  is_active: boolean;
  total_count: string;
}

/** Row shape returned by `inventory.fn_get_unit_conversions` (RETURNS TABLE). */
export interface FnGetUnitConversionsRow {
  id_unit_conversion: string;
  from_unit: string;
  from_abbr: string;
  to_unit: string;
  to_abbr: string;
  factor: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

export async function getUnitById(idUnit: string): Promise<FnGetUnitByIdRow> {
  const rows = await query<FnGetUnitByIdRow>(
    'SELECT * FROM inventory.fn_get_unit_by_id($1)',
    [idUnit],
  );
  return rows[0];
}

export async function getUnitsFilters(
  dto: GetUnitsFiltersDto,
): Promise<FnGetUnitsFiltersRow[]> {
  return query<FnGetUnitsFiltersRow>(
    'SELECT * FROM inventory.fn_get_units_filters($1, $2, $3, $4, $5)',
    [
      dto.name ?? null,
      dto.type ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_unit` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createUnit(dto: CreateUnitDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_unit($1, $2, $3, $4) AS result',
    [dto.name, dto.abbreviation, dto.type ?? null, dto.description ?? null],
  );
  return rows[0].result;
}

/** `ps_update_unit` RETURNS scalar text — read via `rows[0].result`. */
export async function updateUnit(idUnit: string, dto: UpdateUnitDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_unit($1, $2, $3, $4, $5, $6) AS result',
    [
      idUnit,
      dto.name ?? null,
      dto.abbreviation ?? null,
      dto.type ?? null,
      dto.description ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_unit` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteUnit(idUnit: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_unit($1) AS result',
    [idUnit],
  );
  return rows[0].result;
}

export async function getUnitConversions(
  dto: GetUnitConversionsFiltersDto,
): Promise<FnGetUnitConversionsRow[]> {
  return query<FnGetUnitConversionsRow>(
    'SELECT * FROM inventory.fn_get_unit_conversions($1)',
    [dto.unit ?? null],
  );
}

/** `ps_create_unit_conversion` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createUnitConversion(dto: CreateUnitConversionDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_unit_conversion($1, $2, $3) AS result',
    [dto.fromUnit, dto.toUnit, dto.factor],
  );
  return rows[0].result;
}

/** `ps_delete_unit_conversion` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteUnitConversion(idUnitConversion: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_unit_conversion($1) AS result',
    [idUnitConversion],
  );
  return rows[0].result;
}
