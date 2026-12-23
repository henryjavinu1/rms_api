import { Router } from 'express';
import { removeModifier, updateModifier } from '@/controllers/inventory/modifierGroups.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { UpdateModifierDto } from '@/models/inventory/modifierGroups.dto';

/**
 * MODIFIERS [RMS Módulo 6], flat router mounted at `/inventory/modifiers`
 * (not nested under `/modifier-groups/:idGroup`) — `ps_update_modifier`/
 * `ps_delete_modifier` both take only `p_id_modifier`, with no
 * group-scoping param in either function signature, so a parent-group
 * prefix would be misleading (same judgment already used for PR-06
 * recipes' flat router). Read (`fn_get_modifiers_by_group`) and create
 * (`ps_create_modifier`) ARE group-scoped and live under
 * `modifier-groups.routes.ts` instead.
 */
const router = Router();

router.patch('/:idModifier', validateDto(UpdateModifierDto), updateModifier);
router.delete('/:idModifier', removeModifier);

export default router;
