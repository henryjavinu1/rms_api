import { query } from '@/helpers/db.helper';
import { CreateCashClosureDto } from '@/models/cashRegisters/cashClosures.dto';

interface QueryRow<T> {
  result: T;
}

/**
 * `ps_create_cash_closure(p_id_cash_register_session, p_cash_counted,
 * p_closed_by, p_observations DEFAULT NULL)` RETURNS scalar uuid — read
 * via `rows[0].result`. `closedBy` is passed in separately by the
 * controller (from `req.auth.idUser`), not part of the DTO.
 */
export async function createCashClosure(
  dto: CreateCashClosureDto,
  closedBy: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_create_cash_closure($1, $2, $3, $4) AS result',
    [dto.idCashRegisterSession, dto.cashCounted, closedBy, dto.observations ?? null],
  );
  return rows[0].result;
}

/**
 * `ps_void_cash_closure(p_id_cash_closure, p_reason)` RETURNS scalar text
 * — read via `rows[0].result`.
 */
export async function voidCashClosure(idCashClosure: string, reason: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_void_cash_closure($1, $2) AS result',
    [idCashClosure, reason],
  );
  return rows[0].result;
}
