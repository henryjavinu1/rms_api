import { query } from '@/helpers/db.helper';
import {
  AddOrderItemDto,
  CancelOrderDto,
  CancelOrderItemAuthorizedDto,
  CreateOrderDto,
  GetOrdersFiltersDto,
  MergeTablesDto,
  MoveTableDto,
  SendOrderToKitchenDto,
  TransferOrderItemsDto,
  UpdateOrderItemQuantityDto,
} from '@/models/operation/orders.dto';

/** `fn_get_order_by_id_full` RETURNS json (single object). */
export interface OrderFull {
  id_order: string;
  order_number: number;
  order_type: string;
  status: string;
  id_branch: string;
  id_table: string | null;
  table_number: number | null;
  id_waiter: string | null;
  waiter_nick: string | null;
  id_customer: string | null;
  customer_name: string;
  guests: number | null;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  tip_amount: number;
  total: number;
  opened_at: string;
  closed_at: string | null;
  items: Array<{
    id_order_item: string;
    id_product: string;
    product_name: string;
    quantity: number;
    unit_price: number;
    modifiers_total: number;
    notes: string | null;
    seat_number: number | null;
    kitchen_status: string;
    id_station: string;
    station_name: string;
    modifiers: Array<{ id_modifier: string; name: string; extra_price: number }>;
  }>;
}

/** Row shape returned by `operation.fn_get_orders_filters` (RETURNS TABLE). */
export interface FnGetOrdersFiltersRow {
  id_order: string;
  order_number: number;
  order_type: string;
  status: string;
  table_number: number | null;
  total: number;
  opened_at: string;
  total_count: string;
}

interface QueryRow<T> {
  result: T;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

/** `fn_next_order_number(p_id_branch)` RETURNS scalar integer — read via `rows[0].result`. */
export async function nextOrderNumber(idBranch: string): Promise<number> {
  const rows = await query<QueryRow<number>>(
    'SELECT operation.fn_next_order_number($1) AS result',
    [idBranch],
  );
  return rows[0].result;
}

/** `fn_get_order_by_id_full` RETURNS json (single object) — read via `rows[0].result`. */
export async function getOrderByIdFull(idOrder: string): Promise<OrderFull> {
  const rows = await query<QueryRow<OrderFull>>(
    'SELECT operation.fn_get_order_by_id_full($1) AS result',
    [idOrder],
  );
  return rows[0].result;
}

/**
 * `fn_get_orders_filters(p_id_branch, p_order_type DEFAULT NULL, p_status
 * DEFAULT NULL, p_id_waiter DEFAULT NULL, p_date DEFAULT NULL, p_limit
 * DEFAULT 20, p_page DEFAULT 1)` RETURNS TABLE.
 */
export async function getOrdersFilters(
  dto: GetOrdersFiltersDto,
): Promise<FnGetOrdersFiltersRow[]> {
  return query<FnGetOrdersFiltersRow>(
    'SELECT * FROM operation.fn_get_orders_filters($1, $2, $3, $4, $5, $6, $7)',
    [
      dto.idBranch,
      dto.orderType ?? null,
      dto.status ?? null,
      dto.idWaiter ?? null,
      dto.date ?? null,
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_recalculate_order_totals(p_id_order)` RETURNS scalar numeric — read via `rows[0].result`. */
export async function recalculateOrderTotals(idOrder: string): Promise<number> {
  const rows = await query<QueryRow<number>>(
    'SELECT operation.ps_recalculate_order_totals($1) AS result',
    [idOrder],
  );
  return rows[0].result;
}

/**
 * `ps_create_order(p_id_branch, p_order_type, p_created_by, p_id_table
 * DEFAULT NULL, p_id_waiter DEFAULT NULL, p_id_customer DEFAULT NULL,
 * p_guests DEFAULT NULL)` RETURNS scalar uuid — read via `rows[0].result`.
 * `createdBy` comes from `req.auth.idUser`, forwarded by the controller
 * (not part of `CreateOrderDto` — see dto comment).
 */
export async function createOrder(dto: CreateOrderDto, createdBy: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_create_order($1, $2, $3, $4, $5, $6, $7) AS result',
    [
      dto.idBranch,
      dto.orderType,
      createdBy,
      dto.idTable ?? null,
      dto.idWaiter ?? null,
      dto.idCustomer ?? null,
      dto.guests ?? null,
    ],
  );
  return rows[0].result;
}

/**
 * `ps_add_order_item(p_id_order, p_id_product, p_quantity, p_notes
 * DEFAULT NULL, p_seat_number DEFAULT NULL, p_modifier_ids DEFAULT NULL)`
 * RETURNS scalar uuid — read via `rows[0].result`. `modifierIds` travels
 * as a plain `string[]`, no manual cast — `pg` binds it to `uuid[]`.
 */
export async function addOrderItem(idOrder: string, dto: AddOrderItemDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_add_order_item($1, $2, $3, $4, $5, $6) AS result',
    [
      idOrder,
      dto.idProduct,
      dto.quantity,
      dto.notes ?? null,
      dto.seatNumber ?? null,
      dto.modifierIds ?? null,
    ],
  );
  return rows[0].result;
}

/**
 * `ps_update_order_item_quantity(p_id_order_item, p_quantity)` RETURNS
 * scalar uuid — read via `rows[0].result`.
 */
export async function updateOrderItemQuantity(
  idOrderItem: string,
  dto: UpdateOrderItemQuantityDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_update_order_item_quantity($1, $2) AS result',
    [idOrderItem, dto.quantity],
  );
  return rows[0].result;
}

/** `ps_remove_order_item(p_id_order_item)` RETURNS scalar text — read via `rows[0].result`. */
export async function removeOrderItem(idOrderItem: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_remove_order_item($1) AS result',
    [idOrderItem],
  );
  return rows[0].result;
}

/** Row shape returned by `operation.ps_send_order_to_kitchen` (RETURNS TABLE, single row). */
export interface SendOrderToKitchenRow {
  o_kitchen_tickets_created: number;
  o_items_sent: number;
}

/**
 * `ps_cancel_order_item_authorized(p_id_order_item, p_cancel_reason,
 * p_cancelled_by, p_authorized_by, p_id_warehouse DEFAULT NULL)` RETURNS
 * scalar uuid (the parent order id) — read via `rows[0].result`.
 * `cancelledBy` comes from `req.auth.idUser`, forwarded by the controller
 * (not part of the DTO — see dto comment).
 */
export async function cancelOrderItemAuthorized(
  idOrderItem: string,
  dto: CancelOrderItemAuthorizedDto,
  cancelledBy: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_cancel_order_item_authorized($1, $2, $3, $4, $5) AS result',
    [idOrderItem, dto.cancelReason, cancelledBy, dto.authorizedBy, dto.idWarehouse ?? null],
  );
  return rows[0].result;
}

/**
 * `ps_send_order_to_kitchen(p_id_order, p_id_warehouse DEFAULT NULL)`
 * RETURNS TABLE (single row) — read via the full `rows` array.
 */
export async function sendOrderToKitchen(
  idOrder: string,
  dto: SendOrderToKitchenDto,
): Promise<SendOrderToKitchenRow> {
  const rows = await query<SendOrderToKitchenRow>(
    'SELECT * FROM operation.ps_send_order_to_kitchen($1, $2)',
    [idOrder, dto.idWarehouse ?? null],
  );
  return rows[0];
}

/** `ps_mark_item_delivered(p_id_order_item)` RETURNS scalar uuid — read via `rows[0].result`. */
export async function markItemDelivered(idOrderItem: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_mark_item_delivered($1) AS result',
    [idOrderItem],
  );
  return rows[0].result;
}

/** `ps_request_account(p_id_order)` RETURNS scalar uuid — read via `rows[0].result`. */
export async function requestAccount(idOrder: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_request_account($1) AS result',
    [idOrder],
  );
  return rows[0].result;
}

/** `ps_resume_order(p_id_order)` RETURNS scalar uuid — read via `rows[0].result`. */
export async function resumeOrder(idOrder: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_resume_order($1) AS result',
    [idOrder],
  );
  return rows[0].result;
}

/**
 * `ps_cancel_order(p_id_order, p_reason, p_cancelled_by, p_authorized_by
 * DEFAULT NULL)` RETURNS scalar uuid — read via `rows[0].result`.
 * `cancelledBy` comes from `req.auth.idUser`, forwarded by the controller
 * (not part of the DTO — see dto comment).
 */
export async function cancelOrder(
  idOrder: string,
  dto: CancelOrderDto,
  cancelledBy: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_cancel_order($1, $2, $3, $4) AS result',
    [idOrder, dto.reason, cancelledBy, dto.authorizedBy ?? null],
  );
  return rows[0].result;
}

/**
 * `ps_move_table(p_id_order, p_to_table, p_moved_by, p_reason DEFAULT
 * NULL, p_authorized_by DEFAULT NULL)` RETURNS scalar uuid — read via
 * `rows[0].result`. `movedBy` comes from `req.auth.idUser`, forwarded by
 * the controller (not part of the DTO — see dto comment).
 */
export async function moveTable(
  idOrder: string,
  dto: MoveTableDto,
  movedBy: string,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_move_table($1, $2, $3, $4, $5) AS result',
    [idOrder, dto.toTable, movedBy, dto.reason ?? null, dto.authorizedBy ?? null],
  );
  return rows[0].result;
}

/**
 * `ps_merge_tables(p_id_order_origin, p_id_order_destination, p_moved_by,
 * p_reason DEFAULT NULL, p_authorized_by DEFAULT NULL)` RETURNS scalar
 * uuid — read via `rows[0].result`. `movedBy` comes from
 * `req.auth.idUser`, forwarded by the controller (not part of the DTO —
 * see dto comment).
 */
export async function mergeTables(dto: MergeTablesDto, movedBy: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT operation.ps_merge_tables($1, $2, $3, $4, $5) AS result',
    [
      dto.idOrderOrigin,
      dto.idOrderDestination,
      movedBy,
      dto.reason ?? null,
      dto.authorizedBy ?? null,
    ],
  );
  return rows[0].result;
}

/**
 * `ps_transfer_order_items(p_item_ids uuid[], p_id_order_destination,
 * p_moved_by, p_reason DEFAULT NULL)` RETURNS scalar integer — read via
 * `rows[0].result`. `movedBy` comes from `req.auth.idUser`, forwarded by
 * the controller (not part of the DTO — see dto comment). `itemIds`
 * travels as a plain `string[]`, no manual cast — `pg` binds it to
 * `uuid[]`.
 */
export async function transferOrderItems(
  dto: TransferOrderItemsDto,
  movedBy: string,
): Promise<number> {
  const rows = await query<QueryRow<number>>(
    'SELECT operation.ps_transfer_order_items($1, $2, $3, $4) AS result',
    [dto.itemIds, dto.idOrderDestination, movedBy, dto.reason ?? null],
  );
  return rows[0].result;
}
