import { query } from '@/helpers/db.helper';
import {
  CreateEmployeeDto,
  GetEmployeesFiltersDto,
  ToggleEmployeeStatusDto,
  UpdateEmployeeDto,
} from '@/models/security/employees.dto';

/** Row shape returned by `security.fn_get_positions` (RETURNS TABLE). */
export interface FnGetPositionsRow {
  id_position: string;
  name: string;
  description: string | null;
}

/** JSON shape returned by `security.fn_get_employee_by_id_full` (RETURNS json). */
export interface FnGetEmployeeByIdFullResult {
  id_employee: string;
  id_branch: string;
  dni: string;
  first_name: string;
  second_name: string | null;
  first_surname: string;
  second_surname: string | null;
  address: string;
  email: string;
  phone: string;
  active_status: boolean;
  id_position: string | null;
  position_name: string | null;
  has_user: boolean;
}

/** Row shape returned by `security.fn_get_employees_filters` (RETURNS TABLE). */
export interface FnGetEmployeesFiltersRow {
  id_employee: string;
  dni: string;
  full_name: string;
  id_branch: string;
  branch_name: string;
  id_position: string | null;
  position_name: string | null;
  phone: string;
  email: string;
  active_status: boolean;
  has_user: boolean;
  created_at: string;
  total_count: string;
}

/** Row shape returned by `security.fn_get_employees_without_user` (RETURNS TABLE). */
export interface FnGetEmployeesWithoutUserRow {
  id_employee: string;
  full_name: string;
  dni: string;
}

export interface PsCreateEmployeeRow {
  o_id_employee: string;
}

export interface PsUpdateEmployeeRow {
  o_id_employee: string;
}

export interface PsToggleEmployeeStatusRow {
  o_id_employee: string;
  o_active_status: boolean;
}

export interface PsDeleteEmployeeRow {
  o_id_employee: string;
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

export async function getPositions(): Promise<FnGetPositionsRow[]> {
  return query<FnGetPositionsRow>('SELECT * FROM security.fn_get_positions()', []);
}

export async function getEmployeeByIdFull(
  idEmployee: string,
): Promise<FnGetEmployeeByIdFullResult> {
  const rows = await query<QueryRow<FnGetEmployeeByIdFullResult>>(
    'SELECT security.fn_get_employee_by_id_full($1) AS result',
    [idEmployee],
  );
  return rows[0].result;
}

export async function getEmployeesFilters(
  dto: GetEmployeesFiltersDto,
): Promise<FnGetEmployeesFiltersRow[]> {
  return query<FnGetEmployeesFiltersRow>(
    'SELECT * FROM security.fn_get_employees_filters($1, $2, $3, $4, $5, $6)',
    [
      dto.name ?? null,
      dto.dni ?? null,
      dto.idBranch ?? null,
      toNullableBoolean(dto.activeStatus),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

export async function getEmployeesWithoutUser(): Promise<FnGetEmployeesWithoutUserRow[]> {
  return query<FnGetEmployeesWithoutUserRow>(
    'SELECT * FROM security.fn_get_employees_without_user()',
    [],
  );
}

export async function createEmployee(dto: CreateEmployeeDto): Promise<PsCreateEmployeeRow> {
  const rows = await query<PsCreateEmployeeRow>(
    'SELECT * FROM security.ps_create_employee($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
    [
      dto.idBranch,
      dto.dni,
      dto.firstName,
      dto.secondName ?? null,
      dto.firstSurname,
      dto.secondSurname ?? null,
      dto.address,
      dto.email,
      dto.phone,
      dto.idPosition ?? null,
      dto.activeStatus ?? true,
    ],
  );
  return rows[0];
}

export async function updateEmployee(
  idEmployee: string,
  dto: UpdateEmployeeDto,
): Promise<PsUpdateEmployeeRow> {
  const rows = await query<PsUpdateEmployeeRow>(
    'SELECT * FROM security.ps_update_employee($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
    [
      idEmployee,
      dto.idBranch ?? null,
      dto.dni ?? null,
      dto.firstName ?? null,
      dto.secondName ?? null,
      dto.firstSurname ?? null,
      dto.secondSurname ?? null,
      dto.address ?? null,
      dto.email ?? null,
      dto.phone ?? null,
      dto.idPosition ?? null,
    ],
  );
  return rows[0];
}

export async function toggleEmployeeStatus(
  idEmployee: string,
  dto: ToggleEmployeeStatusDto,
): Promise<PsToggleEmployeeStatusRow> {
  const rows = await query<PsToggleEmployeeStatusRow>(
    'SELECT * FROM security.ps_toggle_employee_status($1, $2)',
    [idEmployee, dto.activeStatus],
  );
  return rows[0];
}

export async function deleteEmployee(idEmployee: string): Promise<PsDeleteEmployeeRow> {
  const rows = await query<PsDeleteEmployeeRow>(
    'SELECT * FROM security.ps_delete_employee($1)',
    [idEmployee],
  );
  return rows[0];
}
