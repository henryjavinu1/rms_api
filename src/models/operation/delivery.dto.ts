import { IsBoolean, IsNumber, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

/**
 * DELIVERY / DOMICILIOS [RMS Módulo 12, secciones 15, CU-07]. Maps 8
 * `operation.*` functions from `database/functions/05_operation.sql`
 * (lines 793-975, the end of the file) — operation-module, phase 6/9 of
 * the rms_api plan, PR 5/5 (delivery), the LAST PR closing out the
 * operation module (41 functions total).
 */

/**
 * Maps `ps_create_delivery_order(p_id_branch, p_created_by, p_id_customer,
 * p_id_address DEFAULT NULL, p_delivery_address DEFAULT NULL, p_phone
 * DEFAULT NULL, p_reference DEFAULT NULL, p_delivery_fee DEFAULT 0,
 * p_payment_on_delivery DEFAULT true, p_change_for DEFAULT NULL)`.
 *
 * `p_created_by` is NOT part of this DTO — taken from `req.auth.idUser`
 * in the controller, same "who did this" self-identity convention as
 * `CreateOrderDto`/`ps_create_order` (PR 2/5): it is an audit trail of who
 * opened the order record, there is no legitimate case for creating a
 * delivery order "as" someone else via this endpoint.
 *
 * `idAddress` is optional: when provided, the SQL function looks up the
 * address text from `customers.customer_addresses` and validates it
 * belongs to `idCustomer` (`RAISE EXCEPTION` otherwise); when omitted,
 * `deliveryAddress` is used as free text instead. Both are optional at
 * the DTO level because the SQL function itself only requires "one or the
 * other resolves to a non-empty address" — enforced by the business rule,
 * not by DTO-level cross-field validation.
 */
export class CreateDeliveryOrderDto {
  @IsUUID()
  idBranch!: string;

  @IsUUID()
  idCustomer!: string;

  @IsOptional()
  @IsUUID()
  idAddress?: string;

  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsNumber()
  deliveryFee?: number;

  @IsOptional()
  @IsBoolean()
  paymentOnDelivery?: boolean;

  @IsOptional()
  @IsNumber()
  changeFor?: number;
}

/**
 * Maps `ps_dispatch_delivery(p_id_order, p_id_driver, p_cash_fund_given
 * DEFAULT 0)`. `p_id_order` travels via the route param. `idDriver` and
 * `cashFundGiven` are business data (which employee is dispatched as
 * driver, how much cash float they are handed), not caller identity —
 * both are legitimate body fields, not taken from `req.auth`.
 */
export class DispatchDeliveryDto {
  @IsUUID()
  idDriver!: string;

  @IsOptional()
  @IsNumber()
  cashFundGiven?: number;
}

/**
 * Maps `ps_settle_delivery(p_id_order, p_cash_received,
 * p_settlement_reason DEFAULT NULL)`. `p_id_order` travels via the route
 * param. `settlementReason` is optional at the DTO level because the SQL
 * function only requires it when there is a nonzero cash difference
 * (`RAISE EXCEPTION` fires only in that case) — same "optional at DTO,
 * enforced by business rule" pattern as `CancelOrderDto.authorizedBy`.
 */
export class SettleDeliveryDto {
  @IsNumber()
  cashReceived!: number;

  @IsOptional()
  @IsString()
  settlementReason?: string;
}

/**
 * Maps `ps_report_delivery_not_delivered(p_id_order, p_reason,
 * p_reprogram, p_authorized_by DEFAULT NULL)`. `p_id_order` travels via
 * the route param.
 *
 * `authorizedBy` is an optional body field (NOT `req.auth.idUser`) — same
 * convention already established for `CancelOrderItemAuthorizedDto`/
 * `CancelOrderDto` (PR 3/5): it is a real, possibly DIFFERENT supervisor
 * who authorizes cancelling a non-reprogrammed (definitively not
 * delivered) order, validated only when `reprogram = false` (`RAISE
 * EXCEPTION` fires only in that branch) — business data about who granted
 * permission, not "who called the API". Stays optional at the DTO level
 * because the SQL function only requires it conditionally.
 */
export class ReportDeliveryNotDeliveredDto {
  @IsString()
  reason!: string;

  @IsBoolean()
  reprogram!: boolean;

  @IsOptional()
  @IsUUID()
  authorizedBy?: string;
}

/**
 * Query-param filters for `fn_get_deliveries_filters(p_id_branch,
 * p_id_driver DEFAULT NULL, p_date DEFAULT NULL, p_limit DEFAULT 20,
 * p_page DEFAULT 1)`. Bound via `validateQueryDto` against `req.query` —
 * GET / has no body. `limit`/`page` are validated as numeric strings here
 * and coerced to `number` in the service layer (no `@Type()` — this repo
 * has no `reflect-metadata`), same convention as `GetOrdersFiltersDto`/
 * `GetKitchenTicketsByStationDto`.
 */
export class GetDeliveriesFiltersDto {
  @IsUUID()
  idBranch!: string;

  @IsOptional()
  @IsUUID()
  idDriver?: string;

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
