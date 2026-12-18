import { query } from '@/helpers/db.helper';
import {
  CreateTableDto,
  GetTablesFloorFiltersDto,
  ReserveTableDto,
  SetTableServiceDto,
  UpdateTableDto,
} from '@/models/operation/tables.dto';

/** Row shape returned by `operation.fn_get_tables_floor` (RETURNS TABLE). */
export interface FnGetTablesFloorRow {
  id_table: string;
  id_area: string;
  area_name: string;
  number: number;
  name: string | null;
  capacity: number;
  pos_x: number | null;
  pos_y: number | null;
  shape: string | null;
  status: string;
  id_waiter: string | null;
  waiter_nick: string | null;
  id_order: string | null;
  guests: number | null;
  total: number | null;
  opened_at: string | null;
}

interface QueryRow<T> {
  result: T;
}

/**
 * `fn_get_tables_floor(p_id_branch, p_id_area DEFAULT NULL, p_status
 * DEFAULT NULL, p_id_waiter DEFAULT NULL)` RETURNS TABLE.
 */
export async function getTablesFloor(
  dto: GetTablesFloorFiltersDto,
): Promise<FnGetTablesFloorRow[]> {
  return query<FnGetTablesFloorRow>(
    'SELECT * FROM operation.fn_get_tables_floor($1, $2, $3, $4)',
    [dto.idBranch, dto.idArea ?? null, dto.status ?? null, dto.idWaiter ?? null],
  );
}

/** `ps_create_table` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createTable(dto: CreateTableDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_create_table($1, $2, $3, $4, $5, $6, $7, $8) AS result',
    [
      dto.idBranch,
      dto.idArea,
      dto.number,
      dto.capacity,
      dto.name ?? null,
      dto.posX ?? null,
      dto.posY ?? null,
      dto.shape ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_table` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateTable(idTable: string, dto: UpdateTableDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_update_table($1, $2, $3, $4, $5, $6, $7, $8) AS result',
    [
      idTable,
      dto.idArea ?? null,
      dto.number ?? null,
      dto.capacity ?? null,
      dto.name ?? null,
      dto.posX ?? null,
      dto.posY ?? null,
      dto.shape ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_table` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteTable(idTable: string): Promise<string> {
  const rows = await query<QueryRow<string>>('SELECT operation.ps_delete_table($1) AS result', [
    idTable,
  ]);
  return rows[0].result;
}

/**
 * `ps_reserve_table(p_id_table, p_customer_name, p_reservation_time)`
 * RETURNS scalar uuid — read via `rows[0].result`.
 */
export async function reserveTable(idTable: string, dto: ReserveTableDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_reserve_table($1, $2, $3) AS result',
    [idTable, dto.customerName, dto.reservationTime],
  );
  return rows[0].result;
}

/** `ps_cancel_reservation` RETURNS scalar uuid — read via `rows[0].result`. */
export async function cancelReservation(idTable: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_cancel_reservation($1) AS result',
    [idTable],
  );
  return rows[0].result;
}

/** `ps_mark_table_clean` RETURNS scalar uuid — read via `rows[0].result`. */
export async function markTableClean(idTable: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_mark_table_clean($1) AS result',
    [idTable],
  );
  return rows[0].result;
}

/**
 * `ps_set_table_service(p_id_table, p_out_of_service, p_reason DEFAULT
 * NULL)` RETURNS scalar uuid — read via `rows[0].result`.
 */
export async function setTableService(
  idTable: string,
  dto: SetTableServiceDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_set_table_service($1, $2, $3) AS result',
    [idTable, dto.outOfService, dto.reason ?? null],
  );
  return rows[0].result;
}
