import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

/**
 * OPERATION SETTINGS. Maps the 2 `config.*` operation-settings functions
 * from `database/functions/02_config.sql` (lines 193-256) — one row per
 * branch (upsert), config-module, phase 3/9 of the rms_api plan.
 */

/** Allowed values for `inventory_deduction_moment` enforced by `ps_upsert_operation_settings`. */
const INVENTORY_DEDUCTION_MOMENTS = ['AL_ENVIAR_COCINA', 'AL_COBRAR'] as const;

/** Allowed values for `order_number_reset` enforced by `ps_upsert_operation_settings`. */
const ORDER_NUMBER_RESETS = ['DIARIO', 'NUNCA'] as const;

/**
 * Maps `config.ps_upsert_operation_settings(p_id_branch,p_currency_code,
 * p_currency_symbol,p_tip_enabled,p_tip_percentage,
 * p_max_cashier_discount_pct,p_kitchen_warning_minutes,
 * p_kitchen_late_minutes,p_inventory_deduction_moment,
 * p_delivery_fee_default,p_order_number_reset,p_allow_negative_stock)`.
 * `p_id_branch` comes from the route param (`:idBranch`), NOT the body —
 * every other field is optional (upsert-with-defaults on first insert,
 * partial update on subsequent calls, same COALESCE pattern as the SQL
 * function body).
 */
export class UpsertOperationSettingsDto {
  @IsOptional()
  @IsString()
  currencyCode?: string;

  @IsOptional()
  @IsString()
  currencySymbol?: string;

  @IsOptional()
  @IsBoolean()
  tipEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  tipPercentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  maxCashierDiscountPct?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  kitchenWarningMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  kitchenLateMinutes?: number;

  @IsOptional()
  @IsIn(INVENTORY_DEDUCTION_MOMENTS)
  inventoryDeductionMoment?: (typeof INVENTORY_DEDUCTION_MOMENTS)[number];

  @IsOptional()
  @IsNumber()
  @Min(0)
  deliveryFeeDefault?: number;

  @IsOptional()
  @IsIn(ORDER_NUMBER_RESETS)
  orderNumberReset?: (typeof ORDER_NUMBER_RESETS)[number];

  @IsOptional()
  @IsBoolean()
  allowNegativeStock?: boolean;
}
