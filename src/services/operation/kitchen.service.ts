import { query } from '@/helpers/db.helper';
import { GetKitchenTicketsByStationDto, UpdateItemKitchenStatusDto } from '@/models/operation/kitchen.dto';

/** Row shape returned by `operation.fn_get_kitchen_tickets_by_station` (RETURNS TABLE). */
export interface FnGetKitchenTicketsByStationRow {
  id_order_item: string;
  id_order: string;
  order_number: number;
  order_type: string;
  table_number: number | null;
  product_name: string;
  quantity: number;
  notes: string | null;
  kitchen_status: string;
  sent_at: string;
  minutes_elapsed: number;
  color: string;
  modifiers: Array<{ name: string }>;
}

/** Row shape returned by `operation.fn_get_kitchen_monitor` (RETURNS TABLE, single row). */
export interface FnGetKitchenMonitorRow {
  pending_count: string;
  preparing_count: string;
  ready_count: string;
  late_count: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

/**
 * `fn_get_kitchen_tickets_by_station(p_id_station, p_warning_minutes
 * DEFAULT 10, p_late_minutes DEFAULT 20)` RETURNS TABLE — read via the
 * full `rows` array.
 */
export async function getKitchenTicketsByStation(
  idStation: string,
  dto: GetKitchenTicketsByStationDto,
): Promise<FnGetKitchenTicketsByStationRow[]> {
  return query<FnGetKitchenTicketsByStationRow>(
    'SELECT * FROM operation.fn_get_kitchen_tickets_by_station($1, $2, $3)',
    [idStation, toNullableInt(dto.warningMinutes), toNullableInt(dto.lateMinutes)],
  );
}

/**
 * `ps_update_item_kitchen_status(p_id_order_item, p_new_status)` RETURNS
 * scalar uuid — read via `rows[0].result`.
 */
export async function updateItemKitchenStatus(
  idOrderItem: string,
  dto: UpdateItemKitchenStatusDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_update_item_kitchen_status($1, $2) AS result',
    [idOrderItem, dto.newStatus],
  );
  return rows[0].result;
}

/** `ps_recover_kitchen_item(p_id_order_item)` RETURNS scalar uuid — read via `rows[0].result`. */
export async function recoverKitchenItem(idOrderItem: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_recover_kitchen_item($1) AS result',
    [idOrderItem],
  );
  return rows[0].result;
}

/** `fn_get_kitchen_monitor(p_id_branch)` RETURNS TABLE (single row) — read via the full `rows` array. */
export async function getKitchenMonitor(idBranch: string): Promise<FnGetKitchenMonitorRow> {
  const rows = await query<FnGetKitchenMonitorRow>(
    'SELECT * FROM operation.fn_get_kitchen_monitor($1)',
    [idBranch],
  );
  return rows[0];
}
