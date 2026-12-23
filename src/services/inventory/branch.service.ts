import { query } from '@/helpers/db.helper';
import { CreateBranchDto, GetBranchesFiltersDto, UpdateBranchDto } from '@/models/inventory/branch.dto';

/** Row shape returned by `inventory.fn_get_branch_by_id` (RETURNS TABLE). */
export interface FnGetBranchByIdRow {
  id_branch: string;
  name: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  email: string | null;
  responsible_id: string | null;
  turno_warning_lead_minutes: number;
  is_active: boolean;
}

/** Row shape returned by `inventory.fn_get_branches_filters` (RETURNS TABLE). */
export interface FnGetBranchesFiltersRow {
  id_branch: string;
  name: string;
  city: string;
  phone: string;
  is_active: boolean;
  total_count: string;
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

export async function getBranchById(idBranch: string): Promise<FnGetBranchByIdRow> {
  const rows = await query<FnGetBranchByIdRow>(
    'SELECT * FROM inventory.fn_get_branch_by_id($1)',
    [idBranch],
  );
  return rows[0];
}

export async function getBranchesFilters(
  dto: GetBranchesFiltersDto,
): Promise<FnGetBranchesFiltersRow[]> {
  return query<FnGetBranchesFiltersRow>(
    'SELECT * FROM inventory.fn_get_branches_filters($1, $2, $3, $4)',
    [
      dto.name ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_branch` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createBranch(dto: CreateBranchDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_branch($1, $2, $3, $4, $5, $6, $7, $8, $9) AS result',
    [
      dto.name,
      dto.address,
      dto.city,
      dto.state,
      dto.phone,
      dto.email ?? null,
      dto.responsibleId ?? null,
      dto.observations ?? null,
      dto.turnoWarningLeadMinutes ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_branch` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateBranch(idBranch: string, dto: UpdateBranchDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_branch($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
    [
      idBranch,
      dto.name ?? null,
      dto.address ?? null,
      dto.city ?? null,
      dto.state ?? null,
      dto.phone ?? null,
      dto.email ?? null,
      dto.responsibleId ?? null,
      dto.isActive ?? null,
      dto.turnoWarningLeadMinutes ?? null,
      dto.observations ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_branch` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteBranch(idBranch: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_branch($1) AS result',
    [idBranch],
  );
  return rows[0].result;
}
