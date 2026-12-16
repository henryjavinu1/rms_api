import { query } from '@/helpers/db.helper';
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
