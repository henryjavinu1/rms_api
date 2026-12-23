import { query } from '@/helpers/db.helper';
import { UpsertOperationSettingsDto } from '@/models/config/operationSettings.dto';

/** Row shape returned by `config.fn_get_operation_settings` (RETURNS TABLE, 0 or 1 row). */
export interface FnGetOperationSettingsRow {
  id_operation_setting: string;
  id_branch: string;
  currency_code: string;
  currency_symbol: string;
  tip_enabled: boolean;
  tip_percentage: string | null;
  max_cashier_discount_pct: string;
  kitchen_warning_minutes: number;
  kitchen_late_minutes: number;
  inventory_deduction_moment: string;
  delivery_fee_default: string;
  order_number_reset: string;
  allow_negative_stock: boolean;
}

interface QueryRow<T> {
  result: T;
}

/**
 * `fn_get_operation_settings(p_id_branch uuid)` RETURNS TABLE with 0 or 1
 * row (one record per branch, by DDL) — returns `null` when the branch has
 * no settings configured yet instead of throwing, mirroring
 * `getCompanyTaxProfile`'s null-when-absent convention from PR-5.
 */
export async function getOperationSettings(
  idBranch: string,
): Promise<FnGetOperationSettingsRow | null> {
  const rows = await query<FnGetOperationSettingsRow>(
    'SELECT * FROM config.fn_get_operation_settings($1)',
    [idBranch],
  );
  return rows[0] ?? null;
}

/**
 * `ps_upsert_operation_settings` RETURNS scalar uuid — read via
 * `rows[0].result`. `p_id_branch` is the route param, every other
 * parameter is optional (COALESCE-on-insert / partial-update-on-update,
 * enforced SQL-side).
 */
export async function upsertOperationSettings(
  idBranch: string,
  dto: UpsertOperationSettingsDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT config.ps_upsert_operation_settings($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS result',
    [
      idBranch,
      dto.currencyCode ?? null,
      dto.currencySymbol ?? null,
      dto.tipEnabled ?? null,
      dto.tipPercentage ?? null,
      dto.maxCashierDiscountPct ?? null,
      dto.kitchenWarningMinutes ?? null,
      dto.kitchenLateMinutes ?? null,
      dto.inventoryDeductionMoment ?? null,
      dto.deliveryFeeDefault ?? null,
      dto.orderNumberReset ?? null,
      dto.allowNegativeStock ?? null,
    ],
  );
  return rows[0].result;
}
