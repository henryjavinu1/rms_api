import {
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';

/**
 * ORDERS CORE [RMS Módulo 10, sección 13]. Maps 8 `operation.*` functions
 * from `database/functions/05_operation.sql` (lines 200-446) —
 * operation-module, phase 6/9 of the rms_api plan, PR 2/5 (orders core).
 *
 * ORDER LIFECYCLE / ACTIONS [RMS Módulo 10/11, secciones 13.5, CU-01,
 * CU-02, CU-08] adds the 9 DTOs below (lines ~450-710) — PR 3/5.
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

/**
 * Maps `ps_cancel_order_item_authorized(p_id_order_item, p_cancel_reason,
 * p_cancelled_by, p_authorized_by, p_id_warehouse DEFAULT NULL)`.
 * `p_id_order_item` travels via the route param.
 *
 * `p_cancelled_by` is NOT part of this DTO — taken from `req.auth.idUser`
 * (same self-identity convention as `p_created_by` on `ps_create_order`,
 * PR 2/5): it is "who is performing this cancellation right now", forwarded
 * straight into `security.ps_log_audit` as the actor.
 *
 * `p_authorized_by`, by contrast, IS a body field: the function validates
 * it against `security.users` as a real, possibly DIFFERENT supervisor who
 * authorized the cancellation (`RAISE EXCEPTION` if that user id does not
 * exist) — business data about who granted permission, not "who called the
 * API". Required here (not optional) because the SQL signature has no
 * default for `p_authorized_by` on this function, unlike `ps_cancel_order`.
 *
 * `p_id_warehouse` is an optional body field (`uuid[]`-adjacent single
 * uuid, same no-cast `uuid` convention already proven elsewhere): only
 * used to post a MERMA stock movement when the item was already
 * prepared/ready; omit it and the merma step is skipped.
 */
export class CancelOrderItemAuthorizedDto {
  @IsString()
  cancelReason!: string;

  @IsUUID()
  authorizedBy!: string;

  @IsOptional()
  @IsUUID()
  idWarehouse?: string;
}

/**
 * Maps `ps_send_order_to_kitchen(p_id_order, p_id_warehouse DEFAULT
 * NULL)`. `p_id_order` travels via the route param. `p_id_warehouse` is
 * an optional body field — only used to discount recipe/reventa stock
 * when `inventory_deduction_moment = AL_ENVIAR_COCINA`; omit it and the
 * deduction step is skipped (same optionality as the SQL default).
 */
export class SendOrderToKitchenDto {
  @IsOptional()
  @IsUUID()
  idWarehouse?: string;
}

/**
 * Maps `ps_cancel_order(p_id_order, p_reason, p_cancelled_by,
 * p_authorized_by DEFAULT NULL)`. `p_id_order` travels via the route
 * param.
 *
 * `p_cancelled_by` is NOT part of this DTO — taken from `req.auth.idUser`,
 * same convention as `CancelOrderItemAuthorizedDto` above.
 *
 * `p_authorized_by` IS an optional body field here (unlike the item-level
 * cancel above, which requires it): the SQL function only demands a
 * supervisor when the order already has items sent to kitchen
 * (`v_has_sent`) — `RAISE EXCEPTION` only fires in that case, so it must
 * stay optional at the DTO level and let the business rule reject it.
 */
export class CancelOrderDto {
  @IsString()
  reason!: string;

  @IsOptional()
  @IsUUID()
  authorizedBy?: string;
}

/**
 * Maps `ps_move_table(p_id_order, p_to_table, p_moved_by, p_reason
 * DEFAULT NULL, p_authorized_by DEFAULT NULL)`. `p_id_order` travels via
 * the route param.
 *
 * `p_moved_by` is NOT part of this DTO — taken from `req.auth.idUser`,
 * same self-identity convention as `p_cancelled_by` above: "who is moving
 * this order right now", forwarded into `operation.order_table_moves` as
 * the actor.
 *
 * `p_reason`/`p_authorized_by` ARE optional body fields: the SQL function
 * never validates or requires either one for a plain table move (no
 * `RAISE EXCEPTION` tied to them), they are simply recorded for audit in
 * `order_table_moves` — legitimate optional business data about why/who
 * approved the move, not caller identity.
 */
export class MoveTableDto {
  @IsUUID()
  toTable!: string;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsUUID()
  authorizedBy?: string;
}

/**
 * Maps `ps_merge_tables(p_id_order_origin, p_id_order_destination,
 * p_moved_by, p_reason DEFAULT NULL, p_authorized_by DEFAULT NULL)`.
 *
 * `p_moved_by` is NOT part of this DTO — taken from `req.auth.idUser`,
 * same convention as `MoveTableDto`. `p_reason`/`p_authorized_by` ARE
 * optional body fields for the same reason as `MoveTableDto` (recorded in
 * `order_table_moves`, never validated/required by the SQL function).
 */
export class MergeTablesDto {
  @IsUUID()
  idOrderOrigin!: string;

  @IsUUID()
  idOrderDestination!: string;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsUUID()
  authorizedBy?: string;
}

/**
 * Maps `ps_transfer_order_items(p_item_ids uuid[], p_id_order_destination,
 * p_moved_by, p_reason DEFAULT NULL)`.
 *
 * `p_moved_by` is NOT part of this DTO — taken from `req.auth.idUser`,
 * same convention as `MoveTableDto`/`MergeTablesDto`. `p_reason` IS an
 * optional body field, same reasoning as above. `itemIds` travels as a
 * plain `string[]` (uuid[] over the wire), same no-cast convention already
 * proven for `AddOrderItemDto.modifierIds` — `pg` binds it to `uuid[]`.
 */
export class TransferOrderItemsDto {
  @IsArray()
  @IsUUID('4', { each: true })
  itemIds!: string[];

  @IsUUID()
  idOrderDestination!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
