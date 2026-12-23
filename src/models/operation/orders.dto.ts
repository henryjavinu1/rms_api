import { IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

/**
 * ORDERS CORE [RMS Módulo 10, sección 13]. Maps 8 `operation.*` functions
 * from `database/functions/05_operation.sql` (lines 200-446) —
 * operation-module, phase 6/9 of the rms_api plan, PR 2/5 (orders core).
 */

const ORDER_TYPES = ['MESA', 'MOSTRADOR', 'LLEVAR', 'DOMICILIO'] as const;

/**
 * Query-param filters for `fn_get_orders_filters(p_id_branch,
 * p_order_type DEFAULT NULL, p_status DEFAULT NULL, p_id_waiter DEFAULT
 * NULL, p_date DEFAULT NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`.
 * Bound via `validateQueryDto` against `req.query` — GET / has no body.
 * `limit`/`page` are validated as numeric strings here and coerced to
 * `number` in the service layer (no `@Type()` — this repo has no
 * `reflect-metadata`), same convention as `GetAuditLogFiltersDto`.
 */
export class GetOrdersFiltersDto {
  @IsUUID()
  idBranch!: string;

  @IsOptional()
  @IsString()
  orderType?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsUUID()
  idWaiter?: string;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  limit?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  page?: string;
}

/**
 * Maps `ps_create_order(p_id_branch, p_order_type, p_created_by,
 * p_id_table DEFAULT NULL, p_id_waiter DEFAULT NULL, p_id_customer
 * DEFAULT NULL, p_guests DEFAULT NULL)`.
 *
 * `p_created_by` is NOT part of this DTO — it is taken from
 * `req.auth.idUser` in the controller (same "who did this" self-identity
 * convention as `purchaseReceipts.controller.ts#create`): it is an audit
 * trail of who opened the order record in the system, there is no
 * legitimate case for opening an order "as" someone else via this
 * endpoint.
 *
 * `p_id_waiter`, by contrast, IS a body field here: the SQL function
 * assigns it to the table (`UPDATE operation.tables SET id_waiter =
 * p_id_waiter`) as the server assigned to that table for the shift — a
 * host/cashier legitimately opens a MESA order and assigns it to a
 * different waiter than themselves (this is explicit business data, not
 * "who is calling the API").
 */
export class CreateOrderDto {
  @IsUUID()
  idBranch!: string;

  @IsIn(ORDER_TYPES)
  orderType!: string;

  @IsOptional()
  @IsUUID()
  idTable?: string;

  @IsOptional()
  @IsUUID()
  idWaiter?: string;

  @IsOptional()
  @IsUUID()
  idCustomer?: string;

  @IsOptional()
  @IsInt()
  guests?: number;
}

/**
 * Maps `ps_add_order_item(p_id_order, p_id_product, p_quantity, p_notes
 * DEFAULT NULL, p_seat_number DEFAULT NULL, p_modifier_ids DEFAULT
 * NULL)`. `p_id_order` travels via the route param, not here.
 * `modifierIds` is a plain `string[]` (uuid[] over the wire, same
 * no-cast convention already proven for `uuid[]` params elsewhere in this
 * module's PRs — `pg` driver handles the array binding).
 */
export class AddOrderItemDto {
  @IsUUID()
  idProduct!: string;

  @IsNumber()
  quantity!: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsInt()
  seatNumber?: number;

  @IsOptional()
  @IsUUID('4', { each: true })
  modifierIds?: string[];
}

/**
 * Maps `ps_update_order_item_quantity(p_id_order_item, p_quantity)`.
 * `p_id_order_item` travels via the route param, not here.
 */
export class UpdateOrderItemQuantityDto {
  @IsNumber()
  quantity!: number;
}
