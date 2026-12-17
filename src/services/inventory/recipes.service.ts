import { query } from '@/helpers/db.helper';
import { RecipeItemInput, UpsertRecipeDto } from '@/models/inventory/recipes.dto';

/** One `items` entry nested inside `fn_get_recipe_by_product`'s json result. */
export interface RecipeItemSummary {
  id_recipe_item: string;
  id_ingredient: string;
  ingredient_name: string;
  quantity: number;
  id_unit: string;
  unit_abbr: string;
  waste_pct: number;
  ingredient_cost: number | null;
}

/** `inventory.fn_get_recipe_by_product` RETURNS json (single object, or null). */
export interface RecipeFull {
  id_recipe: string;
  id_product: string;
  yield_portions: number;
  notes: string | null;
  items: RecipeItemSummary[];
}

/** Row shape returned by `inventory.fn_get_recipe_usage` (RETURNS TABLE). */
export interface FnGetRecipeUsageRow {
  id_product: string;
  product_name: string;
  quantity: number;
  unit_abbr: string;
}

/** Row shape returned by `inventory.ps_recalculate_recipe_costs` (RETURNS TABLE, single row). */
export interface PsRecalculateRecipeCostsRow {
  o_updated_count: number;
}

interface QueryRow<T> {
  result: T;
}

interface ClientValidationError extends Error {
  code?: string;
}

/**
 * Same `RAISE EXCEPTION` → SQLSTATE P0001 → 400 convention used module-wide
 * (see `recipes.controller.ts#handleError`) is reused here for client-side
 * `items` shape errors raised before ever reaching Postgres — one single
 * error-to-400 path for the whole upsert flow instead of two.
 */
function clientValidationError(message: string): ClientValidationError {
  const err = new Error(message) as ClientValidationError;
  err.code = 'P0001';
  return err;
}

/**
 * Validates the shape of each `p_items` jsonb element client-side before it
 * ever reaches Postgres. This repo has no `reflect-metadata`, so nested
 * arrays of plain objects cannot use `@ValidateNested()`/`@Type()` (see
 * `recipes.dto.ts` header) — this is the manual equivalent, mirroring the
 * same "fail fast with a 400-shaped error, defer the deeper business rule
 * to SQL" judgment already used throughout this module (e.g. required
 * fields on `CreateProductDto`). Deeper rules (ingredient must exist, must
 * be `INSUMO` type, must be active) are intentionally left to
 * `ps_upsert_recipe` itself — not duplicated here.
 */
function validateRecipeItems(items: unknown): asserts items is RecipeItemInput[] {
  if (!Array.isArray(items)) {
    throw clientValidationError('items debe ser un arreglo.');
  }

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  items.forEach((item, index) => {
    if (typeof item !== 'object' || item === null) {
      throw clientValidationError(`items[${index}] debe ser un objeto.`);
    }

    const candidate = item as Record<string, unknown>;

    if (typeof candidate.idIngredient !== 'string' || !uuidPattern.test(candidate.idIngredient)) {
      throw clientValidationError(`items[${index}].idIngredient debe ser un uuid válido.`);
    }

    if (typeof candidate.idUnit !== 'string' || !uuidPattern.test(candidate.idUnit)) {
      throw clientValidationError(`items[${index}].idUnit debe ser un uuid válido.`);
    }

    if (typeof candidate.quantity !== 'number' || Number.isNaN(candidate.quantity)) {
      throw clientValidationError(`items[${index}].quantity debe ser un número.`);
    }

    if (
      candidate.wastePct !== undefined &&
      (typeof candidate.wastePct !== 'number' || Number.isNaN(candidate.wastePct))
    ) {
      throw clientValidationError(`items[${index}].wastePct debe ser un número.`);
    }
  });
}

/** Builds the `p_items` jsonb payload from the validated DTO array. */
function buildItemsPayload(items: RecipeItemInput[]): string {
  return JSON.stringify(
    items.map((item) => ({
      id_ingredient: item.idIngredient,
      id_unit: item.idUnit,
      quantity: item.quantity,
      waste_pct: item.wastePct ?? 0,
    })),
  );
}

/** `fn_get_recipe_by_product` RETURNS json (single object or null) — read via `rows[0].result`. */
export async function getRecipeByProduct(idProduct: string): Promise<RecipeFull | null> {
  const rows = await query<QueryRow<RecipeFull | null>>(
    'SELECT inventory.fn_get_recipe_by_product($1) AS result',
    [idProduct],
  );
  return rows[0].result;
}

/** `fn_calculate_recipe_cost` RETURNS scalar numeric — read via `rows[0].result`. */
export async function calculateRecipeCost(idRecipe: string): Promise<number> {
  const rows = await query<QueryRow<number>>(
    'SELECT inventory.fn_calculate_recipe_cost($1) AS result',
    [idRecipe],
  );
  return rows[0].result;
}

/**
 * `ps_upsert_recipe` RETURNS scalar uuid — read via `rows[0].result`. `items`
 * is validated client-side (see `validateRecipeItems` above) and serialized
 * to a jsonb-compatible JSON string before being passed as `$4` — `pg`
 * sends a JS string as `text`, and Postgres implicitly casts it to `jsonb`
 * for a `jsonb`-typed function parameter.
 */
export async function upsertRecipe(idProduct: string, dto: UpsertRecipeDto): Promise<string> {
  let itemsPayload: string | null = null;
  if (dto.items !== undefined) {
    validateRecipeItems(dto.items);
    itemsPayload = buildItemsPayload(dto.items);
  }

  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_upsert_recipe($1, $2, $3, $4) AS result',
    [idProduct, dto.yieldPortions ?? null, dto.notes ?? null, itemsPayload],
  );
  return rows[0].result;
}

/**
 * `ps_recalculate_recipe_costs` RETURNS TABLE (single summary row, zero
 * parameters) — batch/admin operation over every RECETA-costed product.
 * Read via `rows[0]` directly, same convention as every other
 * `RETURNS TABLE` function in this module.
 */
export async function recalculateRecipeCosts(): Promise<PsRecalculateRecipeCostsRow> {
  const rows = await query<PsRecalculateRecipeCostsRow>(
    'SELECT * FROM inventory.ps_recalculate_recipe_costs()',
    [],
  );
  return rows[0];
}

/** `fn_get_recipe_usage` RETURNS TABLE (row set) — read via the full `rows` array. */
export async function getRecipeUsage(idIngredient: string): Promise<FnGetRecipeUsageRow[]> {
  return query<FnGetRecipeUsageRow>(
    'SELECT * FROM inventory.fn_get_recipe_usage($1)',
    [idIngredient],
  );
}
