import { IsIn, IsInt, IsNumber, IsOptional, IsPositive, IsString, IsUUID } from 'class-validator';

/**
 * MODIFIER GROUPS + MODIFIERS [RMS Módulo 6]. Maps 8 of the 10
 * `inventory.*modifier*` functions from `database/functions/03_inventory.sql`
 * (lines 816-949) — inventory-module, phase 4/9 of the rms_api plan,
 * seventh PR (07-modifiers). The remaining 2 functions
 * (`fn_get_product_modifier_groups`/`ps_set_product_modifier_groups`, lines
 * 951-988) are the product↔group association and live in
 * `productModifierGroups.dto.ts` instead — a different ownership axis
 * (scoped by `id_product`, not `id_modifier_group`).
 *
 * `modifiers` (the items inside a group, e.g. "Grande"/"Chico") are declared
 * here rather than in their own file: every modifier function
 * (`fn_get_modifiers_by_group`/`ps_create_modifier`) is read/created in the
 * context of an already-existing `id_modifier_group`, and the 2 remaining
 * ones (`ps_update_modifier`/`ps_delete_modifier`) take only `p_id_modifier`
 * — no group-scoping param at all — so they don't need a nested route or a
 * separate "modifiers service" grouping of their own. One file pair per
 * concept would force an artificial split for 2 functions that aren't
 * actually group-scoped.
 *
 * Same conventions consolidated during security-module (design #568,
 * summary #587) and reconfirmed in PR-01..06: string-shaped query DTOs (no
 * `@Type()`, no `reflect-metadata` in this repo), coercion done in the
 * service layer.
 */

/** Query-param filters for `inventory.fn_get_modifier_groups_filters(p_name DEFAULT NULL, p_limit DEFAULT 20, p_page DEFAULT 1)`. */
export class GetModifierGroupsFiltersDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  page?: string;
}

/**
 * Maps `inventory.ps_create_modifier_group(p_name, p_selection_type,
 * p_is_required DEFAULT false, p_max_selections DEFAULT NULL)`. `name` and
 * `selectionType` are SQL-required (RAISE EXCEPTION if blank/invalid);
 * mirrored here with required decorators for a faster 400 without a
 * round-trip to Postgres. `selectionType` is validated client-side against
 * the same `UNICA`/`MULTIPLE` allowlist the SQL function enforces
 * case-insensitively (`UPPER(p_selection_type) NOT IN (...)`)  — accepted
 * here uppercase-only to keep the contract simple; the SQL still
 * uppercases again regardless.
 */
export class CreateModifierGroupDto {
  @IsString()
  name!: string;

  @IsIn(['UNICA', 'MULTIPLE'])
  selectionType!: 'UNICA' | 'MULTIPLE';

  @IsOptional()
  @IsIn(['true', 'false'])
  isRequired?: 'true' | 'false';

  @IsOptional()
  @IsInt()
  maxSelections?: number;
}

/**
 * Maps `inventory.ps_update_modifier_group(p_id_modifier_group, p_name
 * DEFAULT NULL, p_selection_type DEFAULT NULL, p_is_required DEFAULT NULL,
 * p_max_selections DEFAULT NULL)`. All fields optional (partial update,
 * SQL-side COALESCE/NULLIF keeps existing values).
 */
export class UpdateModifierGroupDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(['UNICA', 'MULTIPLE'])
  selectionType?: 'UNICA' | 'MULTIPLE';

  @IsOptional()
  @IsIn(['true', 'false'])
  isRequired?: 'true' | 'false';

  @IsOptional()
  @IsInt()
  maxSelections?: number;
}

/**
 * Maps `inventory.ps_create_modifier(p_id_modifier_group, p_name,
 * p_extra_price DEFAULT 0, p_id_ingredient DEFAULT NULL, p_quantity
 * DEFAULT NULL)`. `idModifierGroup` travels via the route param (`POST
 * /modifier-groups/:idGroup/modifiers`), not the body. `name` is
 * SQL-required; `extraPrice`/`idIngredient`/`quantity` are all SQL-optional.
 */
export class CreateModifierDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsNumber()
  extraPrice?: number;

  @IsOptional()
  @IsUUID()
  idIngredient?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  quantity?: number;
}

/**
 * Maps `inventory.ps_update_modifier(p_id_modifier, p_name DEFAULT NULL,
 * p_extra_price DEFAULT NULL, p_id_ingredient DEFAULT NULL, p_quantity
 * DEFAULT NULL)`. All fields optional (partial update). `idModifier` travels
 * via the route param (`PATCH /modifiers/:idModifier`, not nested under a
 * group — the SQL function itself takes no group-scoping param).
 */
export class UpdateModifierDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  extraPrice?: number;

  @IsOptional()
  @IsUUID()
  idIngredient?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  quantity?: number;
}
