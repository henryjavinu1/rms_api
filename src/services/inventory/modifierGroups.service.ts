import { query } from '@/helpers/db.helper';
import {
  CreateModifierDto,
  CreateModifierGroupDto,
  GetModifierGroupsFiltersDto,
  UpdateModifierDto,
  UpdateModifierGroupDto,
} from '@/models/inventory/modifierGroups.dto';

/** Row shape returned by `inventory.fn_get_modifier_groups_filters` (RETURNS TABLE). */
export interface FnGetModifierGroupsFiltersRow {
  id_modifier_group: string;
  name: string;
  selection_type: string;
  is_required: boolean;
  max_selections: number | null;
  total_count: string;
}

/** Row shape returned by `inventory.fn_get_modifiers_by_group` (RETURNS TABLE). */
export interface FnGetModifiersByGroupRow {
  id_modifier: string;
  name: string;
  extra_price: number;
  id_ingredient: string | null;
  ingredient_name: string | null;
  quantity: number | null;
}

interface QueryRow<T> {
  result: T;
}

function toNullableInt(value: string | undefined): number | null {
  if (value === undefined) return null;
  return parseInt(value, 10);
}

function toNullableBoolean(value: 'true' | 'false' | undefined): boolean | null {
  if (value === undefined) return null;
  return value === 'true';
}

/** `fn_get_modifier_groups_filters` RETURNS TABLE — read via the full `rows` array. */
export async function getModifierGroupsFilters(
  dto: GetModifierGroupsFiltersDto,
): Promise<FnGetModifierGroupsFiltersRow[]> {
  return query<FnGetModifierGroupsFiltersRow>(
    'SELECT * FROM inventory.fn_get_modifier_groups_filters($1, $2, $3)',
    [dto.name ?? null, toNullableInt(dto.limit), toNullableInt(dto.page)],
  );
}

/** `ps_create_modifier_group` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createModifierGroup(dto: CreateModifierGroupDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_modifier_group($1, $2, $3, $4) AS result',
    [dto.name, dto.selectionType, toNullableBoolean(dto.isRequired), dto.maxSelections ?? null],
  );
  return rows[0].result;
}

/** `ps_update_modifier_group` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateModifierGroup(
  idModifierGroup: string,
  dto: UpdateModifierGroupDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_modifier_group($1, $2, $3, $4, $5) AS result',
    [
      idModifierGroup,
      dto.name ?? null,
      dto.selectionType ?? null,
      toNullableBoolean(dto.isRequired),
      dto.maxSelections ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_delete_modifier_group` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteModifierGroup(idModifierGroup: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_modifier_group($1) AS result',
    [idModifierGroup],
  );
  return rows[0].result;
}

/** `fn_get_modifiers_by_group` RETURNS TABLE — read via the full `rows` array. */
export async function getModifiersByGroup(
  idModifierGroup: string,
): Promise<FnGetModifiersByGroupRow[]> {
  return query<FnGetModifiersByGroupRow>(
    'SELECT * FROM inventory.fn_get_modifiers_by_group($1)',
    [idModifierGroup],
  );
}

/** `ps_create_modifier` RETURNS scalar uuid — read via `rows[0].result`. */
export async function createModifier(
  idModifierGroup: string,
  dto: CreateModifierDto,
): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_create_modifier($1, $2, $3, $4, $5) AS result',
    [
      idModifierGroup,
      dto.name,
      dto.extraPrice ?? null,
      dto.idIngredient ?? null,
      dto.quantity ?? null,
    ],
  );
  return rows[0].result;
}

/** `ps_update_modifier` RETURNS scalar uuid — read via `rows[0].result`. */
export async function updateModifier(idModifier: string, dto: UpdateModifierDto): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_update_modifier($1, $2, $3, $4, $5) AS result',
    [idModifier, dto.name ?? null, dto.extraPrice ?? null, dto.idIngredient ?? null, dto.quantity ?? null],
  );
  return rows[0].result;
}

/** `ps_delete_modifier` RETURNS scalar text — read via `rows[0].result`. */
export async function deleteModifier(idModifier: string): Promise<string> {
  const rows = await query<QueryRow<string>>(
    'SELECT inventory.ps_delete_modifier($1) AS result',
    [idModifier],
  );
  return rows[0].result;
}
