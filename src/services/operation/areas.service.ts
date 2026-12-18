import { query } from '@/helpers/db.helper';
import { CreateAreaDto, GetAreasFiltersDto, UpdateAreaDto } from '@/models/operation/areas.dto';

/** Row shape returned by `operation.fn_get_areas` (RETURNS TABLE). */
export interface FnGetAreasRow {
  id_area: string;
  name: string;
  display_order: number;
  is_active: boolean;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: string | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

/** `fn_get_areas(p_id_branch, p_is_active DEFAULT NULL)` RETURNS TABLE. */
export async function getAreas(dto: GetAreasFiltersDto): Promise<FnGetAreasRow[]> {
  return query<FnGetAreasRow>('SELECT * FROM operation.fn_get_areas($1, $2)', [
    dto.idBranch,
    toNullableBoolean(dto.isActive),
  ]);
}

/** `ps_create_area` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createArea(dto: CreateAreaDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_create_area($1, $2, $3) AS result',
    [dto.idBranch, dto.name, dto.displayOrder ?? null],
  );
  return rows[0].result;
}

/** `ps_update_area` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateArea(idArea: string, dto: UpdateAreaDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_update_area($1, $2, $3, $4) AS result',
    [idArea, dto.name ?? null, dto.displayOrder ?? null, dto.isActive ?? null],
  );
  return rows[0].result;
}

/** `ps_delete_area` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteArea(idArea: string): Promise<string> {
  const rows = await query<QueryRow<string>>('SELECT operation.ps_delete_area($1) AS result', [
    idArea,
  ]);
  return rows[0].result;
}
