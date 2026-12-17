import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * BRANCH. Maps the 5 `inventory.*` branch functions from
 * `database/functions/03_inventory.sql` (lines 51-141) — inventory-module,
 * phase 4/9 of the rms_api plan, first PR (01-branch). Same conventions
 * consolidated during security-module (design #568, summary #587) and
 * config-module (summary #589): string-shaped query DTOs (no `@Type()`, no
 * `reflect-metadata` in this repo), coercion done in the service layer.
 *
 * `inventory.fn_generate_document_number(p_document_code)` is NOT mapped to
 * any route in this module — it is an internal helper consumed by future
 * purchase-order/purchase-receipt creation flows (PR-13), the same pattern
 * already used for `fn_get_user_auth_status`/`ps_log_audit` in
 * security-module: the caller never chooses the generated number, so there
 * is no meaningful client-facing operation to expose.
 */

/**
 * Query-param filters for `inventory.fn_get_branches_filters`. Bound via
 * validateQueryDto against req.query — GET / has no body.
 */
export class GetBranchesFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `inventory.ps_create_branch(p_name,p_address,p_city,p_state,
 * p_phone,p_email DEFAULT NULL,p_responsible_id DEFAULT NULL,
 * p_observations DEFAULT NULL,p_turno_warning_lead_minutes DEFAULT 15)`.
 * `name`/`address`/`phone` are SQL-required (RAISE EXCEPTION if blank);
 * mirrored here with required decorators for a faster 400 without a
 * round-trip to Postgres. `city`/`state` are NOT NULL-guarded in SQL but
 * still required columns on INSERT — kept required here too.
 */
export class CreateBranchDto {
  @IsString()
  name!: string;

  @IsString()
  address!: string;

  @IsString()
  city!: string;

  @IsString()
  state!: string;

  @IsString()
  phone!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsUUID()
  responsibleId?: string;

  @IsOptional()
  @IsString()
  observations?: string;

  @IsOptional()
  @IsInt()
  turnoWarningLeadMinutes?: number;
}

/**
 * Maps `inventory.ps_update_branch(p_id_branch,p_name,p_address,p_city,
 * p_state,p_phone,p_email,p_responsible_id,p_is_active,
 * p_turno_warning_lead_minutes,p_observations)`. All fields optional
 * (partial update, SQL-side COALESCE/NULLIF keeps existing values).
 */
export class UpdateBranchDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsUUID()
  responsibleId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  turnoWarningLeadMinutes?: number;

  @IsOptional()
  @IsString()
  observations?: string;
}
