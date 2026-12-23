import { Router } from 'express';
import { list, set } from '@/controllers/inventory/productModifierGroups.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { SetProductModifierGroupsDto } from '@/models/inventory/productModifierGroups.dto';

/**
 * `mergeParams: true` is required — this router is mounted nested under
 * `/inventory/products/:idProduct/modifier-groups` (see products.routes.ts),
 * and without it `req.params.idProduct` from the parent route would NOT be
 * visible here (Express does not forward parent params to a child router
 * by default) — same requirement as PR-05's `productImages.routes.ts`.
 */
const router = Router({ mergeParams: true });

router.get('/', list);
router.put('/', validateDto(SetProductModifierGroupsDto), set);

export default router;
