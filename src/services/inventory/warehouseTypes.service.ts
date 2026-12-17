import { query } from '@/helpers/db.helper';
import {
  CreateWarehouseTypeDto,
  GetWarehouseTypesFiltersDto,
  UpdateWarehouseTypeDto,
} from '@/models/inventory/warehouseTypes.dto';

/** Row shape returned by `inventory.fn_get_warehouse_types` (RETURNS TABLE). */
export interface FnGetWarehouseTypesRow {
  id_warehouse_type: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

/** `fn_get_warehouse_types` RETURNS TABLE — read via the full `rows` array. */
export async function getWarehouseTypes(
  dto: GetWarehouseTypesFiltersDto,
): Promise<FnGetWarehouseTypesRow[]> {
  return query<FnGetWarehouseTypesRow>(
    'SELECT * FROM inventory.fn_get_warehouse_types($1, $2)',
    [dto.name ?? null, toNullableBoolean(dto.isActive)],
  );
}

/** `ps_create_warehouse_type` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createWarehouseType(dto: CreateWarehouseTypeDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_warehouse_type($1, $2) AS result',
    [dto.name, dto.description ?? null],
  );
  return rows[0].result;
}

/** `ps_update_warehouse_type` RETURNS scalar text — read via `rows[0].result`. */
export async function updateWarehouseType(
  idWarehouseType: string,
  dto: UpdateWarehouseTypeDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_warehouse_type($1, $2, $3, $4) AS result',
    [idWarehouseType, dto.name ?? null, dto.description ?? null, dto.isActive ?? null],
  );
  return rows[0].result;
}

/** `ps_delete_warehouse_type` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteWarehouseType(idWarehouseType: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_warehouse_type($1) AS result',
    [idWarehouseType],
  );
  return rows[0].result;
}
