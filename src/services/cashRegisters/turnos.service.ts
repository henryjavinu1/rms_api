import { query } from '@/helpers/db.helper';
import { AssignEmployeeTurnoDto, CreateTurnoDto, GetTurnosFiltersDto } from '@/models/cashRegisters/turnos.dto';

/** Row shape returned by `cash_registers.fn_get_turnos` (RETURNS TABLE). */
export interface FnGetTurnosRow {
  id_turno: string;
  id_branch: string;
  branch_name: string;
  name: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
}

interface QueryRow<T> {
  result: T;
}

/** `fn_get_turnos(p_id_branch DEFAULT NULL)` RETURNS TABLE. */
export async function getTurnos(dto: GetTurnosFiltersDto): Promise<FnGetTurnosRow[]> {
  return query<FnGetTurnosRow>('SELECT * FROM cash_registers.fn_get_turnos($1)', [
    dto.idBranch ?? null,
  ]);
}

/** `ps_create_turno` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createTurno(dto: CreateTurnoDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_create_turno($1, $2, $3, $4) AS result',
    [dto.idBranch, dto.name, dto.startTime, dto.endTime],
  );
  return rows[0].result;
}

/** `ps_delete_turno` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteTurno(idTurno: string): Promise<string> {
  const rows = await query<QueryRow<string>>('SELECT cash_registers.ps_delete_turno($1) AS result', [
    idTurno,
  ]);
  return rows[0].result;
}

/**
 * `ps_assign_employee_turno(p_id_user, p_id_turno)` RETURNS scalar uuid —
 * read via `rows[0].result`. Neither param is a "who did this" actor; both
 * are business data (the employee, the shift), so none comes from
 * `req.auth.idUser`.
 */
export async function assignEmployeeTurno(
  idTurno: string,
  dto: AssignEmployeeTurnoDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_assign_employee_turno($1, $2) AS result',
    [dto.idUser, idTurno],
  );
  return rows[0].result;
}
