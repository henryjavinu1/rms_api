import { Router } from 'express';
import { create, list, remove, update } from '@/controllers/inventory/supplierBankAccounts.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateSupplierBankAccountDto,
  UpdateSupplierBankAccountDto,
} from '@/models/inventory/supplierBankAccounts.dto';

/**
 * `mergeParams: true` is required — this router is mounted nested under
 * `/inventory/suppliers/:idSupplier/bank-accounts` (see
 * suppliers.routes.ts), and without it `req.params.idSupplier` from the
 * parent route would NOT be visible here (Express does not forward parent
 * params to a child router by default). Same pattern as PR-05's
 * `productImages.routes.ts`.
 */
const router = Router({ mergeParams: true });

router.get('/', list);
router.post('/', validateDto(CreateSupplierBankAccountDto), create);
router.patch('/:idAccount', validateDto(UpdateSupplierBankAccountDto), update);
router.delete('/:idAccount', remove);

export default router;
