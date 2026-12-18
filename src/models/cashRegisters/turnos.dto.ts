import { IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * TURNO. Maps 4 of the 9 `cash_registers.*` functions from
 * `database/functions/06_cash_registers.sql` (lines 97-153) —
 * cash-registers-module, phase 7/9 of the rms_api plan, PR 1/3 (cash
 * register + turno).
 */

/** Maps `fn_get_turnos(p_id_branch DEFAULT NULL)`. */
export class GetTurnosFiltersDto {
  @IsOptional()
  @IsUUID()
  idBranch?: string;
}

/** Maps `ps_create_turno(p_id_branch, p_name, p_start_time, p_end_time)`. Times travel as `HH:MM[:SS]` strings, parsed by Postgres `time without time zone`. */
export class CreateTurnoDto {
  @IsUUID()
  idBranch!: string;

  @IsString()
  name!: string;

  @IsString()
  startTime!: string;

  @IsString()
  endTime!: string;
}

/**
 * Maps `ps_assign_employee_turno(p_id_user, p_id_turno)`. `p_id_turno`
 * travels via the route param, not here. Both SQL params are NOT NULL
 * (no DEFAULT) but neither represents "who is acting now" — `p_id_user`
 * is the employee BEING assigned to the shift (business data, possibly a
 * different person than the caller), so it stays a body field, not
 * `req.auth.idUser`.
 */
export class AssignEmployeeTurnoDto {
  @IsUUID()
  idUser!: string;
}
