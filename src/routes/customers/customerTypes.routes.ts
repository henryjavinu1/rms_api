import { Router } from 'express';
import {
  create,
  list,
  remove,
  update,
} from '@/controllers/customers/customerTypes.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateCustomerTypeDto,
  GetCustomerTypesFiltersDto,
  UpdateCustomerTypeDto,
} from '@/models/customers/customerTypes.dto';

/**
 * CUSTOMER_TYPE, mounted at `/customers/types`. Groups the 4
 * `customers.*` functions from `04_customers.sql` (lines 12-57) —
 * customers-module, phase 5/9 of the rms_api plan, PR A (types + core).
 */
const router = Router();

router.get('/', validateQueryDto(GetCustomerTypesFiltersDto), list);
router.post('/', validateDto(CreateCustomerTypeDto), create);
router.patch('/:id', validateDto(UpdateCustomerTypeDto), update);
router.delete('/:id', remove);

export default router;
