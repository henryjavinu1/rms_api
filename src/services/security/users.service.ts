import { query } from '@/helpers/db.helper';
import {
  ChangeOwnPasswordDto,
  ResetUserPasswordDto,
  SaveUserMenuAccessDto,
  SetUserPinDto,
} from '@/models/security/userSelfService.dto';
import {
  CreateUserDto,
  GetUsersFiltersDto,
  SetUserStateDto,
  ToggleUserStatusDto,
  UpdateUserDto,
} from '@/models/security/users.dto';

/** JSON shape returned by `security.fn_get_user_by_id_full` (RETURNS json). */
export interface FnGetUserByIdFullResult {
  id_user: string;
  nick_name: string;
  id_employee: string;
  employee_full_name: string;
  id_role: string;
  role_name: string;
  is_active: boolean;
  state: string;
  first_login: boolean;
  has_pin: boolean;
  created_at: string;
  updated_at: string;
}

/** Row shape returned by `security.fn_get_users_filters` (RETURNS TABLE). */
export interface FnGetUsersFiltersRow {
  id_user: string;
  nick_name: string;
  id_employee: string;
  employee_full_name: string;
  id_role: string;
  role_name: string;
  is_active: boolean;
  state: string;
  first_login: boolean;
  created_at: string;
  total_count: string;
}

export interface PsCreateUserRow {
  o_id_user: string;
  o_nick_name: string;
  o_temp_password: string;
}

export interface PsUpdateUserRow {
  o_id_user: string;
}

export interface PsToggleUserStatusRow {
  o_id_user: string;
  o_is_active: boolean;
}

export interface PsSetUserStateRow {
  o_id_user: string;
  o_state: string;
}

export interface PsDeleteUserRow {
  o_id_user: string;
}

export interface PsChangeOwnPasswordRow {
  o_id_user: string;
}

export interface PsResetUserPasswordRow {
  o_id_user: string;
  o_temp_password: string;
}

export interface PsSetUserPinRow {
  o_id_user: string;
}

export interface PsSaveUserMenuAccessRow {
  o_id_user: string;
  o_total_assigned: number;
}

/** Row shape returned by `security.fn_get_user_menu_access` (RETURNS TABLE(id_menu_module uuid)). */
export interface FnGetUserMenuAccessRow {
  id_menu_module: string;
}

/** Row shape returned by `security.fn_get_user_menu_access_self` (RETURNS TABLE(code varchar)). */
export interface FnGetUserMenuAccessSelfRow {
  code: string;
}

/** Row shape returned by `security.fn_get_menu_catalog` (RETURNS TABLE). */
export interface FnGetMenuCatalogRow {
  id_menu_module: string;
  code: string;
  name: string;
  icon: string | null;
  id_parent: string | null;
  path: string | null;
  sort_order: number;
}

interface QueryRow<T> {
  result: T;
}

export async function getUserByIdFull(idUser: string): Promise<FnGetUserByIdFullResult> {
  const rows = await query<QueryRow<FnGetUserByIdFullResult>>(
    'SELECT security.fn_get_user_by_id_full($1) AS result',
    [idUser],
  );
  return rows[0].result;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

export async function getUsersFilters(
  dto: GetUsersFiltersDto,
): Promise<FnGetUsersFiltersRow[]> {
  return query<FnGetUsersFiltersRow>(
    'SELECT * FROM security.fn_get_users_filters($1, $2, $3, $4, $5)',
    [
      dto.nickName ?? null,
      dto.idRole ?? null,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

export async function createUser(dto: CreateUserDto): Promise<PsCreateUserRow> {
  const rows = await query<PsCreateUserRow>(
    'SELECT * FROM security.ps_create_user($1, $2, $3, $4, $5)',
    [
      dto.idEmployee,
      dto.idRole,
      dto.nickName ?? null,
      dto.password ?? null,
      dto.isActive ?? true,
    ],
  );
  return rows[0];
}

export async function updateUser(
  idUser: string,
  dto: UpdateUserDto,
): Promise<PsUpdateUserRow> {
  const rows = await query<PsUpdateUserRow>(
    'SELECT * FROM security.ps_update_user($1, $2, $3)',
    [idUser, dto.idRole ?? null, dto.isActive ?? null],
  );
  return rows[0];
}

export async function toggleUserStatus(
  idUser: string,
  dto: ToggleUserStatusDto,
): Promise<PsToggleUserStatusRow> {
  const rows = await query<PsToggleUserStatusRow>(
    'SELECT * FROM security.ps_toggle_user_status($1, $2)',
    [idUser, dto.isActive],
  );
  return rows[0];
}

export async function setUserState(
  idUser: string,
  dto: SetUserStateDto,
): Promise<PsSetUserStateRow> {
  const rows = await query<PsSetUserStateRow>(
    'SELECT * FROM security.ps_set_user_state($1, $2)',
    [idUser, dto.state],
  );
  return rows[0];
}

export async function deleteUser(idUser: string): Promise<PsDeleteUserRow> {
  const rows = await query<PsDeleteUserRow>(
    'SELECT * FROM security.ps_delete_user($1)',
    [idUser],
  );
  return rows[0];
}

/**
 * Self-service password change. `idUser` MUST come from `req.auth.idUser`
 * (post-`validarJwt`) at the controller layer — this is the authenticated
 * user changing their OWN password, never a third party's.
 */
export async function changeOwnPassword(
  idUser: string,
  dto: ChangeOwnPasswordDto,
): Promise<PsChangeOwnPasswordRow> {
  const rows = await query<PsChangeOwnPasswordRow>(
    'SELECT * FROM security.ps_change_own_password($1, $2, $3)',
    [idUser, dto.currentPassword, dto.newPassword],
  );
  return rows[0];
}

/** Admin-initiated reset for another user; `idUser` comes from the path param. */
export async function resetUserPassword(
  idUser: string,
  dto: ResetUserPasswordDto,
): Promise<PsResetUserPasswordRow> {
  const rows = await query<PsResetUserPasswordRow>(
    'SELECT * FROM security.ps_reset_user_password($1, $2)',
    [idUser, dto.newPassword ?? null],
  );
  return rows[0];
}

export async function setUserPin(
  idUser: string,
  dto: SetUserPinDto,
): Promise<PsSetUserPinRow> {
  const rows = await query<PsSetUserPinRow>(
    'SELECT * FROM security.ps_set_user_pin($1, $2)',
    [idUser, dto.pinCode],
  );
  return rows[0];
}

/**
 * `p_menu_module_ids` is `uuid[]` in SQL. The `pg` driver serializes a
 * native JS string array into the Postgres array literal automatically
 * when passed as a query parameter — no manual `ARRAY[...]::uuid[]`
 * string-building or explicit cast needed. Verified against this
 * project's `db.helper.query` (thin wrapper over `pg.Pool.query`).
 */
export async function saveUserMenuAccess(
  idUser: string,
  dto: SaveUserMenuAccessDto,
): Promise<PsSaveUserMenuAccessRow> {
  const rows = await query<PsSaveUserMenuAccessRow>(
    'SELECT * FROM security.ps_save_user_menu_access($1, $2)',
    [idUser, dto.menuModuleIds],
  );
  return rows[0];
}

export async function getUserMenuAccess(idUser: string): Promise<FnGetUserMenuAccessRow[]> {
  return query<FnGetUserMenuAccessRow>(
    'SELECT * FROM security.fn_get_user_menu_access($1)',
    [idUser],
  );
}

/**
 * `idUser` MUST come from `req.auth.idUser` (post-`validarJwt`) at the
 * controller layer — self menu access, never a third party's.
 */
export async function getUserMenuAccessSelf(
  idUser: string,
): Promise<FnGetUserMenuAccessSelfRow[]> {
  return query<FnGetUserMenuAccessSelfRow>(
    'SELECT * FROM security.fn_get_user_menu_access_self($1)',
    [idUser],
  );
}

export async function getMenuCatalog(): Promise<FnGetMenuCatalogRow[]> {
  return query<FnGetMenuCatalogRow>('SELECT * FROM security.fn_get_menu_catalog()');
}
