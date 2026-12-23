import { IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

/**
 * CASH CLOSURES (arqueo). Maps the 2 `cash_registers.*` closure functions
 * from `database/functions/06_cash_registers.sql` (lines 348-389,
 * `-- CASH CLOSURE (arqueo) [22.5]`) — cash-registers-module, phase 7/9 of
 * the rms_api plan, PR 3/3.
 */

/**
 * Maps `ps_create_cash_closure(p_id_cash_register_session, p_cash_counted,
 * p_closed_by, p_observations DEFAULT NULL)`. `p_id_cash_register_session`
 * travels via the body (no existing closure resource to anchor a route
 * param to at creation time, same reasoning as `OpenCashRegisterSessionDto`
 * in PR 2). `p_closed_by` is NOT here — it is taken from `req.auth.idUser`
 * in the controller: the SQL param has no DEFAULT (required, NOT NULL) and
 * represents "who is closing this session right now", same self-identity
 * convention established for `p_id_user` on
 * `ps_open_cash_register_session` (PR 2).
 */
export class CreateCashClosureDto {
  @IsUUID()
  idCashRegisterSession!: string;

  @IsNumber()
  @Min(0)
  cashCounted!: number;

  @IsOptional()
  @IsString()
  observations?: string;
}

/**
 * Maps `ps_void_cash_closure(p_id_cash_closure, p_reason)`.
 * `p_id_cash_closure` travels via the route param.
 */
export class VoidCashClosureDto {
  @IsString()
  reason!: string;
}
