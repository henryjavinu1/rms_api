import { query } from '@/helpers/db.helper';
import {
  AssignCashRegisterUserDto,
  CreateCashRegisterDto,
  GetCashRegistersFiltersDto,
  UpdateCashRegisterDto,
} from '@/models/cashRegisters/cashRegisters.dto';

/** Row shape returned by `cash_registers.fn_get_cash_registers_filters` (RETURNS TABLE). */
export interface FnGetCashRegistersFiltersRow {
  id_cash_register: string;
  name: string;
  id_branch: string;
  arqueo_obligatorio: boolean;
  is_active: boolean;
  has_open_session: boolean;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: string | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

/** `fn_get_cash_registers_filters(p_id_branch, p_is_active DEFAULT NULL)` RETURNS TABLE. */
export async function getCashRegistersFilters(
  dto: GetCashRegistersFiltersDto,
): Promise<FnGetCashRegistersFiltersRow[]> {
  return query<FnGetCashRegistersFiltersRow>(
    'SELECT * FROM cash_registers.fn_get_cash_registers_filters($1, $2)',
    [dto.idBranch ?? null, toNullableBoolean(dto.isActive)],
  );
}

/** `ps_create_cash_register` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createCashRegister(dto: CreateCashRegisterDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_create_cash_register($1, $2, $3, $4) AS result',
    [dto.idBranch, dto.name, dto.description ?? null, dto.arqueoObligatorio ?? null],
  );
  return rows[0].result;
}

/** `ps_update_cash_register` RETURNS scalar text — read via `rows[0].result`. */
export async function updateCashRegister(
  idCashRegister: string,
  dto: UpdateCashRegisterDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_update_cash_register($1, $2, $3, $4, $5) AS result',
    [
      idCashRegister,
      dto.name ?? null,
      dto.description ?? null,
      dto.arqueoObligatorio ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_cash_register` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteCashRegister(idCashRegister: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_delete_cash_register($1) AS result',
    [idCashRegister],
  );
  return rows[0].result;
}

/**
 * `ps_assign_cash_register_user(p_id_cash_register, p_id_user,
 * p_assigned_by, p_observations DEFAULT NULL)` RETURNS scalar uuid — read
 * via `rows[0].result`. `assignedBy` is passed in separately by the
 * controller (from `req.auth.idUser`), not part of the DTO.
 */
export async function assignCashRegisterUser(
  idCashRegister: string,
  dto: AssignCashRegisterUserDto,
  assignedBy: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_assign_cash_register_user($1, $2, $3, $4) AS result',
    [idCashRegister, dto.idUser, assignedBy, dto.observations ?? null],
  );
  return rows[0].result;
}
