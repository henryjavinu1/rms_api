import { Router } from 'express';
import { create, list, remove, update } from '@/controllers/inventory/supplierContacts.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { CreateSupplierContactDto, UpdateSupplierContactDto } from '@/models/inventory/supplierContacts.dto';

/**
 * `mergeParams: true` is required — this router is mounted nested under
 * `/inventory/suppliers/:idSupplier/contacts` (see suppliers.routes.ts),
 * and without it `req.params.idSupplier` from the parent route would NOT
 * be visible here (Express does not forward parent params to a child
 * router by default). Same pattern as PR-05's `productImages.routes.ts`.
 */
const router = Router({ mergeParams: true });

router.get('/', list);
router.post('/', validateDto(CreateSupplierContactDto), create);
router.patch('/:idContact', validateDto(UpdateSupplierContactDto), update);
router.delete('/:idContact', remove);

export default router;
