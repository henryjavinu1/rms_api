import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * CASH REGISTER. Maps 5 of the 9 `cash_registers.*` functions from
 * `database/functions/06_cash_registers.sql` (lines 20-95) —
 * cash-registers-module, phase 7/9 of the rms_api plan, PR 1/3 (cash
 * register + turno).
 */

/** Maps `fn_get_cash_registers_filters(p_id_branch, p_is_active DEFAULT NULL)`. */
export class GetCashRegistersFiltersDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;

  @IsOptional()
  @IsString()
  isActive?: string;
}

/** Maps `ps_create_cash_register(p_id_branch, p_name, p_description DEFAULT NULL, p_arqueo_obligatorio DEFAULT false)`. */
export class CreateCashRegisterDto {
  @IsUUID()
  idBranch!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  arqueoObligatorio?: boolean;
}

/**
 * Maps `ps_update_cash_register(p_id_cash_register, p_name DEFAULT NULL,
 * p_description DEFAULT NULL, p_arqueo_obligatorio DEFAULT NULL,
 * p_is_active DEFAULT NULL)`. `p_id_cash_register` travels via the route
 * param, not here.
 */
export class UpdateCashRegisterDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  arqueoObligatorio?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Maps `ps_assign_cash_register_user(p_id_cash_register, p_id_user,
 * p_assigned_by, p_observations DEFAULT NULL)`. `p_id_cash_register`
 * travels via the route param. `p_assigned_by` is NOT here — it is taken
 * from `req.auth.idUser` in the controller: `p_assigned_by` has no SQL
 * DEFAULT (required, NOT NULL) and represents "who is assigning this
 * user right now", the same self-identity convention already established
 * for `ps_create_order`/`ps_create_delivery_order` (operation-module).
 */
export class AssignCashRegisterUserDto {
  @IsUUID()
  idUser!: string;

  @IsOptional()
  @IsString()
  observations?: string;
}
