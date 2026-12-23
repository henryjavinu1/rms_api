import { IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

/**
 * CASH MOVEMENTS / GASTOS. Maps the 3 `cash_registers.*` movement
 * functions from `database/functions/06_cash_registers.sql` (lines
 * 442-519, `-- CASH MOVEMENTS / GASTOS [RMS 21.1-21.3]`) —
 * cash-registers-module, phase 7/9 of the rms_api plan, PR 3/3.
 */

/**
 * Maps `fn_get_cash_movements_filters(p_id_cash_register_session DEFAULT
 * NULL, p_type DEFAULT NULL, p_id_expense_category DEFAULT NULL, p_status
 * DEFAULT NULL, p_date_from DEFAULT NULL, p_date_to DEFAULT NULL, p_limit
 * DEFAULT 20, p_page DEFAULT 1)`.
 */
export class GetCashMovementsFiltersDto {
  @IsOptional()
  @IsUUID()
  idCashRegisterSession?: string;

  @IsOptional()
  @IsIn(['INGRESO', 'EGRESO'])
  type?: string;

  @IsOptional()
  @IsUUID()
  idExpenseCategory?: string;

  @IsOptional()
  @IsString()
  status?: string;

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
 * Maps `ps_create_cash_movement(p_id_user, p_type, p_amount,
 * p_descriptions, p_id_cash_register_session DEFAULT NULL,
 * p_expense_origin DEFAULT 'CAJA', p_id_expense_category DEFAULT NULL,
 * p_id_employee DEFAULT NULL, p_id_supplier DEFAULT NULL, p_id_file
 * DEFAULT NULL, p_observations DEFAULT NULL)`. `p_id_user` is NOT here —
 * it is taken from `req.auth.idUser` in the controller: it is the first
 * SQL param, has no DEFAULT (required, NOT NULL), and represents "who is
 * registering this movement right now", same self-identity convention
 * established for `p_id_user`/`p_closed_by` elsewhere in this module.
 */
export class CreateCashMovementDto {
  @IsIn(['INGRESO', 'EGRESO'])
  type!: string;

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsString()
  descriptions!: string;

  @IsOptional()
  @IsUUID()
  idCashRegisterSession?: string;

  @IsOptional()
  @IsIn(['CAJA', 'EXTERNO'])
  expenseOrigin?: string;

  @IsOptional()
  @IsUUID()
  idExpenseCategory?: string;

  @IsOptional()
  @IsUUID()
  idEmployee?: string;

  @IsOptional()
  @IsUUID()
  idSupplier?: string;

  @IsOptional()
  @IsUUID()
  idFile?: string;

  @IsOptional()
  @IsString()
  observations?: string;
}

/**
 * Maps `ps_annul_cash_movement(p_id_cash_movements, p_reason)`.
 * `p_id_cash_movements` travels via the route param.
 */
export class AnnulCashMovementDto {
  @IsString()
  reason!: string;
}
