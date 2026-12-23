import { query } from '@/helpers/db.helper';
import { CreateCashMovementDto, GetCashMovementsFiltersDto } from '@/models/cashRegisters/cashMovements.dto';

/** Row shape returned by `cash_registers.fn_get_cash_movements_filters` (RETURNS TABLE). */
export interface FnGetCashMovementsFiltersRow {
  id_cash_movements: string;
  type: string;
  expense_origin: string;
  amount: number;
  descriptions: string;
  category_name: string | null;
  status: string;
  created_at: string;
  total_count: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * `fn_get_cash_movements_filters(p_id_cash_register_session DEFAULT NULL,
 * p_type DEFAULT NULL, p_id_expense_category DEFAULT NULL, p_status
 * DEFAULT NULL, p_date_from DEFAULT NULL, p_date_to DEFAULT NULL, p_limit
 * DEFAULT 20, p_page DEFAULT 1)` RETURNS TABLE.
 */
export async function getCashMovementsFilters(
  dto: GetCashMovementsFiltersDto,
): Promise<FnGetCashMovementsFiltersRow[]> {
  return query<FnGetCashMovementsFiltersRow>(
    'SELECT * FROM cash_registers.fn_get_cash_movements_filters($1, $2, $3, $4, $5, $6, $7, $8)',
    [
      dto.idCashRegisterSession ?? null,
      dto.type ?? null,
      dto.idExpenseCategory ?? null,
      dto.status ?? null,
      dto.dateFrom ?? null,
      dto.dateTo ?? null,
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/**
 * `ps_create_cash_movement(p_id_user, p_type, p_amount, p_descriptions,
 * p_id_cash_register_session DEFAULT NULL, p_expense_origin DEFAULT
 * 'CAJA', p_id_expense_category DEFAULT NULL, p_id_employee DEFAULT NULL,
 * p_id_supplier DEFAULT NULL, p_id_file DEFAULT NULL, p_observations
 * DEFAULT NULL)` RETURNS scalar uuid — read via `rows[0].result`. `idUser`
 * is passed in separately by the controller (from `req.auth.idUser`), not
 * part of the DTO.
 */
export async function createCashMovement(dto: CreateCashMovementDto, idUser: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_create_cash_movement($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS result',
    [
      idUser,
      dto.type,
      dto.amount,
      dto.descriptions,
      dto.idCashRegisterSession ?? null,
      dto.expenseOrigin ?? null,
      dto.idExpenseCategory ?? null,
      dto.idEmployee ?? null,
      dto.idSupplier ?? null,
      dto.idFile ?? null,
      dto.observations ?? null,
    ],
  );
  return rows[0].result;
}

/**
 * `ps_annul_cash_movement(p_id_cash_movements, p_reason)` RETURNS scalar
 * text — read via `rows[0].result`.
 */
export async function annulCashMovement(idCashMovements: string, reason: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_annul_cash_movement($1, $2) AS result',
    [idCashMovements, reason],
  );
  return rows[0].result;
}
