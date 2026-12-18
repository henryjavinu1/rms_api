import { query } from '@/helpers/db.helper';
import {
  CreateDeliveryOrderDto,
  DispatchDeliveryDto,
  GetDeliveriesFiltersDto,
  ReportDeliveryNotDeliveredDto,
  SettleDeliveryDto,
} from '@/models/operation/delivery.dto';

/** `fn_get_delivery_by_order` RETURNS json (single object). */
export interface DeliveryByOrder {
  id_delivery: string;
  id_order: string;
  id_customer: string;
  delivery_address: string;
  phone: string;
  reference: string | null;
  delivery_fee: number;
  payment_on_delivery: boolean;
  change_for: number | null;
  id_driver: string | null;
  driver_name: string;
  cash_fund_given: number | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  settled_at: string | null;
  settlement_difference: number | null;
}

/** Row shape returned by `operation.fn_get_dispatch_board` (RETURNS TABLE). */
export interface FnGetDispatchBoardRow {
  id_order: string;
  order_number: number;
  status: string;
  customer_name: string;
  delivery_address: string;
  id_driver: string | null;
  driver_name: string;
  dispatched_at: string | null;
}

/** Row shape returned by `operation.ps_settle_delivery` (RETURNS TABLE, single row). */
export interface SettleDeliveryRow {
  o_id_order: string;
  o_difference: number;
}

/** Row shape returned by `operation.fn_get_deliveries_filters` (RETURNS TABLE). */
export interface FnGetDeliveriesFiltersRow {
  id_order: string;
  order_number: number;
  status: string;
  driver_name: string;
  delivery_fee: number;
  dispatched_at: string | null;
  delivered_at: string | null;
  total_count: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

/** `fn_get_delivery_by_order(p_id_order)` RETURNS json (single object) — read via `rows[0].result`. */
export async function getDeliveryByOrder(idOrder: string): Promise<DeliveryByOrder> {
  const rows = await query<QueryRow<DeliveryByOrder>>(
    'SELECT operation.fn_get_delivery_by_order($1) AS result',
    [idOrder],
  );
  return rows[0].result;
}

/** `fn_get_dispatch_board(p_id_branch)` RETURNS TABLE — read via the full `rows` array. */
export async function getDispatchBoard(idBranch: string): Promise<FnGetDispatchBoardRow[]> {
  return query<FnGetDispatchBoardRow>('SELECT * FROM operation.fn_get_dispatch_board($1)', [
    idBranch,
  ]);
}

/**
 * `ps_create_delivery_order(p_id_branch, p_created_by, p_id_customer,
 * p_id_address DEFAULT NULL, p_delivery_address DEFAULT NULL, p_phone
 * DEFAULT NULL, p_reference DEFAULT NULL, p_delivery_fee DEFAULT 0,
 * p_payment_on_delivery DEFAULT true, p_change_for DEFAULT NULL)` RETURNS
 * scalar uuid — read via `rows[0].result`. `createdBy` comes from
 * `req.auth.idUser`, forwarded by the controller (not part of the DTO —
 * see dto comment).
 */
export async function createDeliveryOrder(
  dto: CreateDeliveryOrderDto,
  createdBy: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_create_delivery_order($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AS result',
    [
      dto.idBranch,
      createdBy,
      dto.idCustomer,
      dto.idAddress ?? null,
      dto.deliveryAddress ?? null,
      dto.phone ?? null,
      dto.reference ?? null,
      dto.deliveryFee ?? null,
      dto.paymentOnDelivery ?? null,
      dto.changeFor ?? null,
    ],
  );
  return rows[0].result;
}

/**
 * `ps_dispatch_delivery(p_id_order, p_id_driver, p_cash_fund_given
 * DEFAULT 0)` RETURNS scalar uuid — read via `rows[0].result`.
 */
export async function dispatchDelivery(
  idOrder: string,
  dto: DispatchDeliveryDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_dispatch_delivery($1, $2, $3) AS result',
    [idOrder, dto.idDriver, dto.cashFundGiven ?? null],
  );
  return rows[0].result;
}

/** `ps_confirm_delivery(p_id_order)` RETURNS scalar uuid — read via `rows[0].result`. */
export async function confirmDelivery(idOrder: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_confirm_delivery($1) AS result',
    [idOrder],
  );
  return rows[0].result;
}

/**
 * `ps_settle_delivery(p_id_order, p_cash_received, p_settlement_reason
 * DEFAULT NULL)` RETURNS TABLE (single row) — read via the full `rows`
 * array, same convention as `ps_send_order_to_kitchen` (PR 3/5) /
 * `fn_get_kitchen_monitor` (PR 4/5).
 */
export async function settleDelivery(
  idOrder: string,
  dto: SettleDeliveryDto,
): Promise<SettleDeliveryRow> {
  const rows = await query<SettleDeliveryRow>(
    'SELECT * FROM operation.ps_settle_delivery($1, $2, $3)',
    [idOrder, dto.cashReceived, dto.settlementReason ?? null],
  );
  return rows[0];
}

/**
 * `ps_report_delivery_not_delivered(p_id_order, p_reason, p_reprogram,
 * p_authorized_by DEFAULT NULL)` RETURNS scalar uuid — read via
 * `rows[0].result`. `authorizedBy` travels via the body (not
 * `req.auth.idUser`) — see dto comment.
 */
export async function reportDeliveryNotDelivered(
  idOrder: string,
  dto: ReportDeliveryNotDeliveredDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_report_delivery_not_delivered($1, $2, $3, $4) AS result',
    [idOrder, dto.reason, dto.reprogram, dto.authorizedBy ?? null],
  );
  return rows[0].result;
}

/**
 * `fn_get_deliveries_filters(p_id_branch, p_id_driver DEFAULT NULL,
 * p_date DEFAULT NULL, p_limit DEFAULT 20, p_page DEFAULT 1)` RETURNS
 * TABLE — read via the full `rows` array.
 */
export async function getDeliveriesFilters(
  dto: GetDeliveriesFiltersDto,
): Promise<FnGetDeliveriesFiltersRow[]> {
  return query<FnGetDeliveriesFiltersRow>(
    'SELECT * FROM operation.fn_get_deliveries_filters($1, $2, $3, $4, $5)',
    [dto.idBranch, dto.idDriver ?? null, dto.date ?? null, toNullableInt(dto.limit), toNullableInt(dto.page)],
  );
}
