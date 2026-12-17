import { query } from '@/helpers/db.helper';
import {
  CreateWarehouseDto,
  GetWarehousesFiltersDto,
  UpdateWarehouseDto,
} from '@/models/inventory/warehouses.dto';

/** Row shape returned by `inventory.fn_get_warehouses_filters` (RETURNS TABLE). */
export interface FnGetWarehousesFiltersRow {
  id_warehouse: string;
  name: string;
  branch_name: string;
  type_name: string;
  is_active: boolean;
  total_count: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

/** `fn_get_warehouses_filters` RETURNS TABLE — read via the full `rows` array. */
export async function getWarehousesFilters(
  dto: GetWarehousesFiltersDto,
): Promise<FnGetWarehousesFiltersRow[]> {
  return query<FnGetWarehousesFiltersRow>(
    'SELECT * FROM inventory.fn_get_warehouses_filters($1, $2, $3, $4, $5)',
    [
      dto.idBranch ?? null,
      dto.name ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_warehouse` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createWarehouse(dto: CreateWarehouseDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_warehouse($1, $2, $3, $4, $5) AS result',
    [dto.idBranch, dto.idWarehouseType, dto.name, dto.capacity ?? null, dto.description ?? null],
  );
  return rows[0].result;
}

/** `ps_update_warehouse` RETURNS scalar text — read via `rows[0].result`. */
export async function updateWarehouse(
  idWarehouse: string,
  dto: UpdateWarehouseDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_warehouse($1, $2, $3, $4, $5) AS result',
    [idWarehouse, dto.name ?? null, dto.capacity ?? null, dto.description ?? null, dto.isActive ?? null],
  );
  return rows[0].result;
}

/** `ps_delete_warehouse` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteWarehouse(idWarehouse: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_warehouse($1) AS result',
    [idWarehouse],
  );
  return rows[0].result;
}
