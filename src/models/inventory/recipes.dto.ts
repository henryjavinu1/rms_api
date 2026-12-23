import { IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';

/**
 * RECIPES / RECIPE_ITEMS [RMS Módulo 5]. Maps the 5 `inventory.*` recipe
 * functions from `database/functions/03_inventory.sql` (lines 673-814) —
 * inventory-module, phase 4/9 of the rms_api plan, sixth PR (06-recipes).
 * Same conventions consolidated during security-module (design #568,
 * summary #587) and reconfirmed in PR-01..05: string-shaped query DTOs (no
 * `@Type()`, no `reflect-metadata` in this repo), coercion done in the
 * service layer.
 *
 * `fn_get_recipe_by_product`/`fn_calculate_recipe_cost`/`fn_get_recipe_usage`
 * are read-only lookups with no body to validate. `ps_recalculate_recipe_costs`
 * takes zero parameters (batch/admin operation over every RECETA-costed
 * product) — no DTO needed.
 */

/**
 * A single `recipe_items` row inside `ps_upsert_recipe`'s `p_items` jsonb
 * array. Confirmed against the function body (lines 758-770): each element
 * is read as `v_item->>'id_ingredient'` (cast to uuid, must reference an
 * active `INSUMO` product), `v_item->>'id_unit'` (cast to uuid),
 * `v_item->>'quantity'` (cast to numeric) and `v_item->>'waste_pct'` (cast
 * to numeric, `COALESCE(...,0)` when absent — optional here to match).
 * `id_recipe_item`/`ingredient_name`/`unit_abbr`/`ingredient_cost` are
 * read-only fields only present in `fn_get_recipe_by_product`'s output
 * shape, never part of the upsert input — intentionally not mirrored here.
 *
 * This repo has no `reflect-metadata`, so nested-object arrays cannot use
 * `@ValidateNested()`/`@Type()` (confirmed repo-wide convention, see
 * products.dto.ts/branch.dto.ts/units.dto.ts headers) — each item is
 * instead validated manually in the service layer (shape + UUID/number
 * checks) before being JSON-stringified into `p_items`.
 */
export interface RecipeItemInput {
  idIngredient: string;
  idUnit: string;
  quantity: number;
  wastePct?: number;
}

/**
 * Maps `inventory.ps_upsert_recipe(p_id_product, p_yield_portions NUMERIC
 * DEFAULT 1, p_notes text DEFAULT NULL, p_items jsonb DEFAULT NULL)`.
 * `idProduct` travels via the route param (`PUT /by-product/:idProduct`),
 * not the body. `yieldPortions`/`notes`/`items` are all SQL-optional
 * (defaults `1`/`NULL`/`NULL`) — mirrored here as optional. `items`, when
 * provided, is validated as a plain array (no `@ValidateNested`, see class
 * doc above on `RecipeItemInput`); each element's shape is checked in
 * `recipes.service.ts#validateRecipeItems` before building the jsonb
 * payload, raising the same 400-mapped error style as a P0001 would.
 */
export class UpsertRecipeDto {
  @IsOptional()
  @IsNumber()
  @IsPositive()
  yieldPortions?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  items?: RecipeItemInput[];
}
