import { IsBoolean, IsOptional, IsString } from 'class-validator';

/**
 * EXPENSE CATEGORIES. Maps the 4 `cash_registers.*` expense category
 * functions from `database/functions/06_cash_registers.sql` (lines
 * 391-440, `-- EXPENSE CATEGORIES [RMS Módulo 18, sección 21.2]`) —
 * cash-registers-module, phase 7/9 of the rms_api plan, PR 3/3.
 */

/** Maps `fn_get_expense_categories(p_is_active DEFAULT true)`. */
export class GetExpenseCategoriesFiltersDto {
  @IsOptional()
  @IsString()
  isActive?: string;
}

/** Maps `ps_create_expense_category(p_name)`. */
export class CreateExpenseCategoryDto {
  @IsString()
  name!: string;
}

/**
 * Maps `ps_update_expense_category(p_id_expense_category, p_name DEFAULT
 * NULL, p_is_active DEFAULT NULL)`. `p_id_expense_category` travels via
 * the route param.
 */
export class UpdateExpenseCategoryDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
