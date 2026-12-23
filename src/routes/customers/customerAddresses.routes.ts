import { Router } from 'express';
import { create, list, remove, update } from '@/controllers/customers/customerAddresses.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { CreateCustomerAddressDto, UpdateCustomerAddressDto } from '@/models/customers/customerAddresses.dto';

/**
 * `mergeParams: true` is required — this router is mounted nested under
 * `/customers/:idCustomer/addresses` (see customers.routes.ts), and
 * without it `req.params.idCustomer` from the parent route would NOT be
 * visible here (Express does not forward parent params to a child router
 * by default). Same pattern as PR-05's `productImages.routes.ts` and
 * PR-11/12's `supplierContacts.routes.ts`.
 */
const router = Router({ mergeParams: true });

router.get('/', list);
router.post('/', validateDto(CreateCustomerAddressDto), create);
router.patch('/:idAddress', validateDto(UpdateCustomerAddressDto), update);
router.delete('/:idAddress', remove);

export default router;
