import { Router } from 'express';
import { getByBranch, upsertByBranch } from '@/controllers/config/operationSettings.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { UpsertOperationSettingsDto } from '@/models/config/operationSettings.dto';

const router = Router();

/**
 * One row per branch — `fn_get_operation_settings`/
 * `ps_upsert_operation_settings` both key by `p_id_branch`. Routed by
 * branch id in the path (`:idBranch`), not a query filter, since this is
 * a single-resource-per-branch upsert (same shape decision as
 * company-tax-profile's single-resource `GET /` + `PUT /`, except this
 * resource is per-branch instead of singleton-global).
 */
router.get('/:idBranch', getByBranch);
router.put('/:idBranch', validateDto(UpsertOperationSettingsDto), upsertByBranch);

export default router;
