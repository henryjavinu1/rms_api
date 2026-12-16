import { query } from '@/helpers/db.helper';
import { CreateRoleDto, GetPermissionsCatalogDto, GetRolesFiltersDto, UpdateRoleDto } from '@/models/security/roles.dto';

/** Row shape returned by `security.fn_get_permissions_catalog` (RETURNS TABLE). */
export interface FnGetPermissionsCatalogRow {
  id_permission: string;
  permission_code: string;
  name_permission: string;
  descriptions: string | null;
  module: string;
}

/** JSON shape returned by `security.fn_get_role_by_id_full` (RETURNS json). */
export interface FnGetRoleByIdFullResult {
  id_role: string;
  role_code: string;
  role_name: string;
  description: string | null;
  state: boolean;
  permission_codes: string[];
}

/** Row shape returned by `security.fn_get_roles_filters` (RETURNS TABLE). */
export interface FnGetRolesFiltersRow {
  id_role: string;
  role_code: string;
  role_name: string;
  description: string | null;
  state: boolean;
  permission_count: string;
  user_count: string;
  created_at: string;
  total_count: string;
}

export interface PsCreateRoleRow {
  o_id_role: string;
}

export interface PsUpdateRoleRow {
  o_id_role: string;
}

export interface PsDeleteRoleRow {
  o_id_role: string;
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

export async function getPermissionsCatalog(
  dto: GetPermissionsCatalogDto,
): Promise<FnGetPermissionsCatalogRow[]> {
  return query<FnGetPermissionsCatalogRow>(
    'SELECT * FROM security.fn_get_permissions_catalog($1)',
    [dto.module ?? null],
  );
}

export async function getRoleByIdFull(idRole: string): Promise<FnGetRoleByIdFullResult> {
  const rows = await query<QueryRow<FnGetRoleByIdFullResult>>(
    'SELECT security.fn_get_role_by_id_full($1) AS result',
    [idRole],
  );
  return rows[0].result;
}

export async function getRolesFilters(dto: GetRolesFiltersDto): Promise<FnGetRolesFiltersRow[]> {
  return query<FnGetRolesFiltersRow>(
    'SELECT * FROM security.fn_get_roles_filters($1, $2, $3, $4)',
    [
      dto.roleName ?? null,
      toNullableBoolean(dto.state),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/**
 * `p_permission_codes` is `text[]` in SQL. Same convention already
 * confirmed for `uuid[]` in PR-2b's `saveUserMenuAccess`: a plain JS
 * `string[]` is passed directly as the query param — the `pg` driver
 * serializes it into the Postgres array literal, no manual cast needed.
 */
export async function createRole(dto: CreateRoleDto): Promise<PsCreateRoleRow> {
  const rows = await query<PsCreateRoleRow>(
    'SELECT * FROM security.ps_create_role($1, $2, $3, $4)',
    [dto.roleCode, dto.roleName, dto.description ?? null, dto.permissionCodes ?? null],
  );
  return rows[0];
}

export async function updateRole(idRole: string, dto: UpdateRoleDto): Promise<PsUpdateRoleRow> {
  const rows = await query<PsUpdateRoleRow>(
    'SELECT * FROM security.ps_update_role($1, $2, $3, $4, $5)',
    [
      idRole,
      dto.roleName ?? null,
      dto.description ?? null,
      dto.state ?? null,
      dto.permissionCodes ?? null,
    ],
  );
  return rows[0];
}

export async function deleteRole(idRole: string): Promise<PsDeleteRoleRow> {
  const rows = await query<PsDeleteRoleRow>('SELECT * FROM security.ps_delete_role($1)', [
    idRole,
  ]);
  return rows[0];
}
