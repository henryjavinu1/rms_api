import { Router } from 'express';
import {
  create,
  createModifier,
  getFilters,
  listModifiers,
  remove,
  update,
} from '@/controllers/inventory/modifierGroups.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateModifierDto,
  CreateModifierGroupDto,
  GetModifierGroupsFiltersDto,
  UpdateModifierGroupDto,
} from '@/models/inventory/modifierGroups.dto';

/**
 * MODIFIER GROUPS [RMS Módulo 6], mounted at `/inventory/modifier-groups`.
 * `/modifier-groups/:idGroup/modifiers` is nested here (GET list + POST
 * create) because both `fn_get_modifiers_by_group`/`ps_create_modifier`
 * filter/scope by `p_id_modifier_group` — same ownership criterion already
 * used for PR-05 product-images. `PATCH`/`DELETE` on a single modifier are
 * NOT here — `ps_update_modifier`/`ps_delete_modifier` take only
 * `p_id_modifier` (no group-scoping param at all), so they live in the flat
 * `modifiers.routes.ts` mounted at `/inventory/modifiers` instead (same
 * "route shape mirrors the function's actual filter params" judgment used
 * for PR-06 recipes).
 */
const router = Router();

router.get('/', validateQueryDto(GetModifierGroupsFiltersDto), getFilters);
router.post('/', validateDto(CreateModifierGroupDto), create);
router.patch('/:id', validateDto(UpdateModifierGroupDto), update);
router.delete('/:id', remove);

router.get('/:idGroup/modifiers', listModifiers);
router.post('/:idGroup/modifiers', validateDto(CreateModifierDto), createModifier);

export default router;
