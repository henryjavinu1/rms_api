import { IsIn, IsOptional, Matches } from 'class-validator';

/**
 * COCINA (KDS) [RMS Módulo 13, sección 16]. Maps 4 `operation.*`
 * functions from `database/functions/05_operation.sql` (lines 716-791) —
 * operation-module, phase 6/9 of the rms_api plan, PR 4/5 (kitchen).
 */

const KITCHEN_STATUSES = ['PREPARANDO', 'LISTO'] as const;

/**
 * Query-param filters for `fn_get_kitchen_tickets_by_station(p_id_station,
 * p_warning_minutes DEFAULT 10, p_late_minutes DEFAULT 20)`.
 * `p_id_station` travels via the route param, not here. Bound via
 * `validateQueryDto` against `req.query` — GET has no body.
 * `warningMinutes`/`lateMinutes` are validated as numeric strings here and
 * coerced to `number` in the service layer (no `@Type()` — this repo has
 * no `reflect-metadata`), same convention as `GetOrdersFiltersDto.limit`/
 * `.page`.
 */
export class GetKitchenTicketsByStationDto {
  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  warningMinutes?: string;

  @IsOptional()
  @Matches(/^[1-9][0-9]*$/)
  lateMinutes?: string;
}

/**
 * Maps `ps_update_item_kitchen_status(p_id_order_item, p_new_status)`.
 * `p_id_order_item` travels via the route param. `p_new_status` only
 * accepts the two forward transitions the function body validates
 * (ENVIADO -> PREPARANDO -> LISTO); the function itself uppercases the
 * value and rejects anything else via `RAISE EXCEPTION`, but the DTO
 * narrows the allowed input to the two real target statuses to fail fast
 * before hitting the DB.
 */
export class UpdateItemKitchenStatusDto {
  @IsIn(KITCHEN_STATUSES)
  newStatus!: string;
}

/**
 * `ps_recover_kitchen_item(p_id_order_item)` takes only the id, which
 * travels via the route param — no body DTO needed, same pattern already
 * used for `ps_mark_item_delivered`/`ps_request_account`/`ps_resume_order`
 * in PR 3/5.
 *
 * `fn_get_kitchen_monitor(p_id_branch)` takes only the id, which travels
 * via the route param — no DTO needed either.
 */
