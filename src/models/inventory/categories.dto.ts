import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * CATEGORIES. Maps the 6 `inventory.*` category functions from
 * `database/functions/03_inventory.sql` (lines 282-410) — inventory-module,
 * phase 4/9 of the rms_api plan, third PR (03-categories). Same conventions
 * consolidated during security-module (design #568, summary #587) and
 * reconfirmed in PR-01 branch (summary #592) / PR-02 units (summary #593):
 * string-shaped query DTOs (no `@Type()`, no `reflect-metadata` in this
 * repo), coercion done in the service layer.
 *
 * There is no `fn_get_category_by_id` function in this section of the SQL —
 * only `fn_get_category_tree`, `fn_get_categories_filters` (paginated flat
 * list), and `fn_get_leaf_categories` exist as read paths. No `GET /:id`
 * route is added; inventing one with no backing SQL function was explicitly
 * avoided per this PR's instructions.
 */

/**
 * Query-param filter for `inventory.fn_get_category_tree(p_is_active
 * DEFAULT NULL)`. SQL returns `json` — a flat array of nodes each carrying
 * `parent_id` + `depth` (recursive CTE flattened via `json_agg`, not a
 * nested tree structure) — confirmed from the actual RETURNS/body, not
 * assumed from the function name.
 */
export class GetCategoryTreeFiltersDto {
  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: 'true' | 'false';
}

/**
 * Query-param filters for `inventory.fn_get_categories_filters(p_name
 * DEFAULT NULL, p_parent_id DEFAULT NULL, p_only_root DEFAULT false,
 * p_is_active DEFAULT NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`.
 */
export class GetCategoriesFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  onlyRoot?: 'true' | 'false';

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
 * Maps `inventory.ps_create_category(p_name, p_description DEFAULT NULL,
 * p_parent_id DEFAULT NULL, p_display_order DEFAULT 0, p_is_active DEFAULT
 * true)`. `name` is SQL-required (RAISE EXCEPTION if blank); mirrored here
 * with a required decorator for a faster 400 without a round-trip to
 * Postgres. `parentId`, when provided, must reference an existing active
 * parent category (SQL-side check, left to Postgres — no dedicated
 * client-side existence check).
 */
export class CreateCategoryDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;

  @IsOptional()
  @IsInt()
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Maps `inventory.ps_update_category(p_id_category, p_name DEFAULT NULL,
 * p_description DEFAULT NULL, p_parent_id DEFAULT NULL, p_display_order
 * DEFAULT NULL, p_is_active DEFAULT NULL)`. All fields optional (partial
 * update, SQL-side COALESCE/NULLIF keeps existing values). SQL also rejects
 * a category being set as its own parent (`p_parent_id = p_id_category`) —
 * left to Postgres, no dedicated client-side self-reference check.
 */
export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;

  @IsOptional()
  @IsInt()
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
