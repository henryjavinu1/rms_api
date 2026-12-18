import { query } from '@/helpers/db.helper';
import {
  CloseCashRegisterSessionDto,
  ForceCloseSessionDto,
  GetSessionsFiltersDto,
  OpenCashRegisterSessionDto,
} from '@/models/cashRegisters/sessions.dto';

/** Row shape returned by `cash_registers.fn_get_active_session` (RETURNS TABLE). */
export interface FnGetActiveSessionRow {
  id_cash_register_session: string;
  id_user: string;
  nick_name: string;
  opened_at: string;
  opening_amount: number;
}

/** Row shape returned by `cash_registers.fn_get_sessions_filters` (RETURNS TABLE). */
export interface FnGetSessionsFiltersRow {
  id_cash_register_session: string;
  cash_register_name: string;
  nick_name: string;
  opened_at: string;
  closed_at: string | null;
  opening_amount: number;
  closing_amount: number | null;
  is_force_closed: boolean;
  total_count: string;
}

/** Row shape returned by `cash_registers.fn_get_pending_before_close` (RETURNS TABLE). */
export interface FnGetPendingBeforeCloseRow {
  order_number: number;
  order_type: string;
  status: string;
}

/** Row shape returned by `cash_registers.fn_get_session_movements_detail` (RETURNS TABLE). */
export interface FnGetSessionMovementsDetailRow {
  id_cash_movements: string;
  movement_type: string;
  descriptions: string;
  amount: number;
  created_at: string;
}

/** Row shape returned by `cash_registers.fn_get_session_sales_by_payment_method` (RETURNS TABLE). */
export interface FnGetSessionSalesByPaymentMethodRow {
  payment_method_name: string;
  total_amount: number;
  sale_count: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

/** `fn_get_active_session(p_id_cash_register)` RETURNS TABLE. */
export async function getActiveSession(
  idCashRegister: string,
): Promise<FnGetActiveSessionRow[]> {
  return query<FnGetActiveSessionRow>(
    'SELECT * FROM cash_registers.fn_get_active_session($1)',
    [idCashRegister],
  );
}

/**
 * `fn_get_sessions_filters(p_id_cash_register, p_id_user, p_date_from,
 * p_date_to, p_limit DEFAULT 20, p_page DEFAULT 1)` RETURNS TABLE.
 */
export async function getSessionsFilters(
  dto: GetSessionsFiltersDto,
): Promise<FnGetSessionsFiltersRow[]> {
  return query<FnGetSessionsFiltersRow>(
    'SELECT * FROM cash_registers.fn_get_sessions_filters($1, $2, $3, $4, $5, $6)',
    [
      dto.idCashRegister ?? null,
      dto.idUser ?? null,
      dto.dateFrom ?? null,
      dto.dateTo ?? null,
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/**
 * `ps_open_cash_register_session(p_id_cash_register, p_id_user,
 * p_opening_amount, p_observations DEFAULT NULL)` RETURNS scalar uuid —
 * read via `rows[0].result`. `dto.idCashRegister` travels via the body
 * (no `:id` route param on `POST /sessions`). `idUser` is passed in
 * separately by the controller (from `req.auth.idUser`), not part of the
 * DTO.
 */
export async function openCashRegisterSession(
  dto: OpenCashRegisterSessionDto,
  idUser: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_open_cash_register_session($1, $2, $3, $4) AS result',
    [dto.idCashRegister, idUser, dto.openingAmount, dto.observations ?? null],
  );
  return rows[0].result;
}

/** `fn_get_expected_amount_session(p_id_cash_register_session)` RETURNS scalar double precision — read via `rows[0].result`. */
export async function getExpectedAmountSession(
  idCashRegisterSession: string,
): Promise<number> {
  const rows = await query<QueryRow<number>>(
    'SELECT cash_registers.fn_get_expected_amount_session($1) AS result',
    [idCashRegisterSession],
  );
  return rows[0].result;
}

/** `fn_get_pending_before_close(p_id_cash_register_session)` RETURNS TABLE. */
export async function getPendingBeforeClose(
  idCashRegisterSession: string,
): Promise<FnGetPendingBeforeCloseRow[]> {
  return query<FnGetPendingBeforeCloseRow>(
    'SELECT * FROM cash_registers.fn_get_pending_before_close($1)',
    [idCashRegisterSession],
  );
}

/**
 * `ps_close_cash_register_session(p_id_cash_register_session,
 * p_closing_amount, p_observations DEFAULT NULL)` RETURNS scalar text —
 * read via `rows[0].result`.
 */
export async function closeCashRegisterSession(
  idCashRegisterSession: string,
  dto: CloseCashRegisterSessionDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_close_cash_register_session($1, $2, $3) AS result',
    [idCashRegisterSession, dto.closingAmount, dto.observations ?? null],
  );
  return rows[0].result;
}

/**
 * `ps_force_close_session(p_id_cash_register_session, p_closing_amount,
 * p_reason, p_admin_user)` RETURNS scalar text — read via
 * `rows[0].result`. `adminUser` is passed in separately by the controller
 * (from `req.auth.idUser`), not part of the DTO.
 */
export async function forceCloseSession(
  idCashRegisterSession: string,
  dto: ForceCloseSessionDto,
  adminUser: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_force_close_session($1, $2, $3, $4) AS result',
    [idCashRegisterSession, dto.closingAmount, dto.reason, adminUser],
  );
  return rows[0].result;
}

/** `fn_get_session_movements_detail(p_id_cash_register_session)` RETURNS TABLE. */
export async function getSessionMovementsDetail(
  idCashRegisterSession: string,
): Promise<FnGetSessionMovementsDetailRow[]> {
  return query<FnGetSessionMovementsDetailRow>(
    'SELECT * FROM cash_registers.fn_get_session_movements_detail($1)',
    [idCashRegisterSession],
  );
}

/** `fn_get_session_sales_by_payment_method(p_id_cash_register_session)` RETURNS TABLE. */
export async function getSessionSalesByPaymentMethod(
  idCashRegisterSession: string,
): Promise<FnGetSessionSalesByPaymentMethodRow[]> {
  return query<FnGetSessionSalesByPaymentMethodRow>(
    'SELECT * FROM cash_registers.fn_get_session_sales_by_payment_method($1)',
    [idCashRegisterSession],
  );
}
