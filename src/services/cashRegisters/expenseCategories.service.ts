import { query } from '@/helpers/db.helper';
import { CreateExpenseCategoryDto, UpdateExpenseCategoryDto } from '@/models/cashRegisters/expenseCategories.dto';

/** Row shape returned by `cash_registers.fn_get_expense_categories` (RETURNS TABLE). */
export interface FnGetExpenseCategoriesRow {
  id_expense_category: string;
  name: string;
  is_active: boolean;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: string | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

/** `fn_get_expense_categories(p_is_active DEFAULT true)` RETURNS TABLE. */
export async function getExpenseCategories(isActive: string | undefined): Promise<FnGetExpenseCategoriesRow[]> {
  return query<FnGetExpenseCategoriesRow>(
    'SELECT * FROM cash_registers.fn_get_expense_categories($1)',
    [toNullableBoolean(isActive)],
  );
}

/** `ps_create_expense_category(p_name)` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createExpenseCategory(dto: CreateExpenseCategoryDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_create_expense_category($1) AS result',
    [dto.name],
  );
  return rows[0].result;
}

/**
 * `ps_update_expense_category(p_id_expense_category, p_name DEFAULT NULL,
 * p_is_active DEFAULT NULL)` RETURNS scalar text — read via `rows[0].result`.
 */
export async function updateExpenseCategory(
  idExpenseCategory: string,
  dto: UpdateExpenseCategoryDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_update_expense_category($1, $2, $3) AS result',
    [idExpenseCategory, dto.name ?? null, dto.isActive ?? null],
  );
  return rows[0].result;
}

/** `ps_delete_expense_category(p_id_expense_category)` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteExpenseCategory(idExpenseCategory: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT cash_registers.ps_delete_expense_category($1) AS result',
    [idExpenseCategory],
  );
  return rows[0].result;
}
