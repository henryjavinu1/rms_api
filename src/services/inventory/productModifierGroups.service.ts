import { query } from '@/helpers/db.helper';
import { SetProductModifierGroupsDto } from '@/models/inventory/productModifierGroups.dto';

/** Row shape returned by `inventory.fn_get_product_modifier_groups` (RETURNS TABLE). */
export interface FnGetProductModifierGroupsRow {
  id_modifier_group: string;
  name: string;
  selection_type: string;
  is_required: boolean;
}

interface QueryRow<T> {
  result: T;
}

/** `fn_get_product_modifier_groups` RETURNS TABLE — read via the full `rows` array. */
export async function getProductModifierGroups(
  idProduct: string,
): Promise<FnGetProductModifierGroupsRow[]> {
  return query<FnGetProductModifierGroupsRow>(
    'SELECT * FROM inventory.fn_get_product_modifier_groups($1)',
    [idProduct],
  );
}

/**
 * `ps_set_product_modifier_groups` RETURNS scalar integer (count of groups
 * assigned) — read via `rows[0].result`. `p_id_modifier_groups` is
 * `uuid[]`; the validated `string[]` from the DTO is passed directly as the
 * query param, no manual `ARRAY[...]::uuid[]` cast needed (same convention
 * already proven for `ps_save_user_menu_access` in
 * `security/userSelfService.service.ts`).
 */
export async function setProductModifierGroups(
  idProduct: string,
  dto: SetProductModifierGroupsDto,
): Promise<number> {
  const rows = await query<QueryRow<number>>(
    'SELECT inventory.ps_set_product_modifier_groups($1, $2) AS result',
    [idProduct, dto.idModifierGroups],
  );
  return rows[0].result;
}
