import { IsUUID } from 'class-validator';

/**
 * PRODUCT ↔ MODIFIER GROUPS association [RMS Módulo 6]. Maps the 2 remaining
 * `inventory.*` modifier functions from `database/functions/03_inventory.sql`
 * (lines 951-988) — inventory-module, phase 4/9 of the rms_api plan,
 * seventh PR (07-modifiers): `fn_get_product_modifier_groups(p_id_product)`
 * and `ps_set_product_modifier_groups(p_id_product, p_id_modifier_groups
 * uuid[])`. Kept out of `modifierGroups.dto.ts` because this is a different
 * ownership axis — scoped by `id_product`, not `id_modifier_group` — same
 * criterion already used to split PR-05 product-images into its own file
 * pair instead of folding it into `products.dto.ts`.
 */

/**
 * Maps `ps_set_product_modifier_groups(p_id_product, p_id_modifier_groups
 * uuid[])`. `idProduct` travels via the route param (`PUT
 * /products/:idProduct/modifier-groups`), not the body — only the array
 * itself is the body. `uuid[]` confirmed handled the same way as
 * `p_menu_module_ids uuid[]` in `security/userSelfService.dto.ts`
 * (`ps_save_user_menu_access`, PR-2b) and `roles.dto.ts`'s
 * `permissionCodes`: a plain JS `string[]` with `@IsUUID('all', { each:
 * true })`, passed directly as the query param with NO manual
 * `ARRAY[...]::uuid[]` cast — the `pg` driver serializes it correctly on
 * its own (confirmed convention, see `users.service.ts` comment at that
 * call site and `roles.service.ts` lines 93-94).
 */
export class SetProductModifierGroupsDto {
  @IsUUID('all', { each: true })
  idModifierGroups!: string[];
}
