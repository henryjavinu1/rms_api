import { IsDateString, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

/**
 * SESSIONS. Maps the 9 `cash_registers.*` session functions from
 * `database/functions/06_cash_registers.sql` (lines 159-345,
 * `-- SESSIONS [RMS 22.3-22.6]`) — cash-registers-module, phase 7/9 of the
 * rms_api plan, PR 2/3.
 */

/** Maps `fn_get_sessions_filters(p_id_cash_register, p_id_user, p_date_from, p_date_to, p_limit DEFAULT 20, p_page DEFAULT 1)`. */
export class GetSessionsFiltersDto {
  @IsOptional()
  @IsUUID()
  idCashRegister?: string;

  @IsOptional()
  @IsUUID()
  idUser?: string;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `ps_open_cash_register_session(p_id_cash_register, p_id_user,
 * p_opening_amount, p_observations DEFAULT NULL)`. `POST /sessions` has
 * no `:id` route param (unlike PR 1's `assign-user`), so `idCashRegister`
 * travels via the body here. `p_id_user` is NOT here — it is taken from
 * `req.auth.idUser` in the controller: the SQL param has no DEFAULT
 * (required, NOT NULL) and represents "who is opening this session right
 * now", same self-identity convention established for
 * `ps_assign_cash_register_user`/`ps_create_order` (PR 1,
 * operation-module).
 */
export class OpenCashRegisterSessionDto {
  @IsUUID()
  idCashRegister!: string;

  @IsNumber()
  @Min(0)
  openingAmount!: number;

  @IsOptional()
  @IsString()
  observations?: string;
}

/**
 * Maps `ps_close_cash_register_session(p_id_cash_register_session,
 * p_closing_amount, p_observations DEFAULT NULL)`. `p_id_cash_register_session`
 * travels via the route param.
 */
export class CloseCashRegisterSessionDto {
  @IsNumber()
  @Min(0)
  closingAmount!: number;

  @IsOptional()
  @IsString()
  observations?: string;
}

/**
 * Maps `ps_force_close_session(p_id_cash_register_session,
 * p_closing_amount, p_reason, p_admin_user)`. `p_id_cash_register_session`
 * travels via the route param. `p_admin_user` is NOT here — it is taken
 * from `req.auth.idUser` in the controller: the SQL param has no DEFAULT
 * (required, NOT NULL), is passed to `security.ps_log_audit` as the
 * acting actor, and represents "the administrator forcing this close
 * right now" — same self-identity convention as `p_id_user` above.
 */
export class ForceCloseSessionDto {
  @IsNumber()
  @Min(0)
  closingAmount!: number;

  @IsString()
  reason!: string;
}
