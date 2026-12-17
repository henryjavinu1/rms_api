import { query } from '@/helpers/db.helper';
import {
  CreateCategoryDto,
  GetCategoriesFiltersDto,
  GetCategoryTreeFiltersDto,
  UpdateCategoryDto,
} from '@/models/inventory/categories.dto';

/**
 * Single node shape returned inside `inventory.fn_get_category_tree`'s json
 * array (`json_agg(json_build_object(...))`) — flat list with `parent_id` +
 * `depth`, not a nested tree. Confirmed from the function body in
 * `database/functions/03_inventory.sql`, not assumed from the name.
 */
export interface CategoryTreeNode {
  id_category: string;
  name: string;
  parent_id: string | null;
  display_order: number;
  is_active: boolean;
  depth: number;
}

/** Row shape returned by `inventory.fn_get_categories_filters` (RETURNS TABLE). */
export interface FnGetCategoriesFiltersRow {
  id_category: string;
  name: string;
  description: string | null;
  parent_id: string | null;
  parent_name: string | null;
  display_order: number;
  is_active: boolean;
  total_count: string;
}

/** Row shape returned by `inventory.fn_get_leaf_categories` (RETURNS TABLE). */
export interface FnGetLeafCategoriesRow {
  id_category: string;
  name: string;
  parent_id: string | null;
}

interface QueryRow<T> {
  result: T;
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

/** `fn_get_category_tree` RETURNS json (already a flat array) — returned as-is. */
export async function getCategoryTree(
  dto: GetCategoryTreeFiltersDto,
): Promise<CategoryTreeNode[]> {
  const rows = await query<QueryRow<CategoryTreeNode[]>>(
    'SELECT inventory.fn_get_category_tree($1) AS result',
    [toNullableBoolean(dto.isActive)],
  );
  return rows[0].result;
}

export async function getLeafCategories(): Promise<FnGetLeafCategoriesRow[]> {
  return query<FnGetLeafCategoriesRow>('SELECT * FROM inventory.fn_get_leaf_categories()', []);
}

export async function getCategoriesFilters(
  dto: GetCategoriesFiltersDto,
): Promise<FnGetCategoriesFiltersRow[]> {
  return query<FnGetCategoriesFiltersRow>(
    'SELECT * FROM inventory.fn_get_categories_filters($1, $2, $3, $4, $5, $6)',
    [
      dto.name ?? null,
      dto.parentId ?? null,
      toNullableBoolean(dto.onlyRoot) ?? false,
      toNullableBoolean(dto.isActive),
      toNullableInt(dto.limit),
      toNullableInt(dto.page),
    ],
  );
}

/** `ps_create_category` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createCategory(dto: CreateCategoryDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_category($1, $2, $3, $4, $5) AS result',
    [
      dto.name,
      dto.description ?? null,
      dto.parentId ?? null,
      dto.displayOrder ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_category` RETURNS scalar text — read via `rows[0].result`. */
export async function updateCategory(
  idCategory: string,
  dto: UpdateCategoryDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_category($1, $2, $3, $4, $5, $6) AS result',
    [
      idCategory,
      dto.name ?? null,
      dto.description ?? null,
      dto.parentId ?? null,
      dto.displayOrder ?? null,
      dto.isActive ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_category` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteCategory(idCategory: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_category($1) AS result',
    [idCategory],
  );
  return rows[0].result;
}
