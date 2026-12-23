import { query } from '@/helpers/db.helper';
import {
  CreateInternalLocationDto,
  GetInternalLocationsFiltersDto,
  UpdateInternalLocationDto,
} from '@/models/inventory/internalLocations.dto';

/** Row shape returned by `inventory.fn_get_internal_locations` (RETURNS TABLE). */
export interface FnGetInternalLocationsRow {
  id_internal_location: string;
  name: string;
  code: string;
  is_default_holding: boolean;
  is_active: boolean;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

/** `fn_get_internal_locations` RETURNS TABLE — read via the full `rows` array. */
export async function getInternalLocations(
  dto: GetInternalLocationsFiltersDto,
): Promise<FnGetInternalLocationsRow[]> {
  return query<FnGetInternalLocationsRow>(
    'SELECT * FROM inventory.fn_get_internal_locations($1, $2)',
    [dto.idWarehouse ?? null, toNullableBoolean(dto.isActive)],
  );
}

/** `ps_create_internal_location` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createInternalLocation(dto: CreateInternalLocationDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_internal_location($1, $2, $3, $4, $5) AS result',
    [dto.idWarehouse, dto.name, dto.code, dto.capacity ?? null, dto.description ?? null],
  );
  return rows[0].result;
}

/** `ps_update_internal_location` RETURNS scalar text — read via `rows[0].result`. */
export async function updateInternalLocation(
  idInternalLocation: string,
  dto: UpdateInternalLocationDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_internal_location($1, $2, $3, $4, $5, $6) AS result',
    [
      idInternalLocation,
      dto.name ?? null,
      dto.code ?? null,
      dto.capacity ?? null,
      dto.isActive ?? null,
      dto.description ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_internal_location` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteInternalLocation(idInternalLocation: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_internal_location($1) AS result',
    [idInternalLocation],
  );
  return rows[0].result;
}
