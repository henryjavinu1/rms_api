import { Router } from 'express';
import {
  create,
  getByPhone,
  getDefault,
  getById,
  getFilters,
  remove,
  toggleStatus,
  update,
} from '@/controllers/customers/customers.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateCustomerDto,
  GetCustomersFiltersDto,
  ToggleCustomerStatusDto,
  UpdateCustomerDto,
} from '@/models/customers/customers.dto';

/**
 * CUSTOMERS core [RMS 11.3], mounted at `/customers` (module root).
 * Groups 7 `customers.*` functions from `04_customers.sql` (lines
 * 63-222) + the bonus `fn_get_default_customer_id` from `07_sales.sql`
 * (line 21) — customers-module, phase 5/9 of the rms_api plan, PR A
 * (types + core).
 *
 * `/default` and `/by-phone/:phone` are literal-segment routes mounted
 * BEFORE `/:id` so Express does not swallow them into the `:id` param
 * route — same ordering convention used module-wide whenever a flat
 * router mixes a literal path with a single-segment `:id` param.
 */
const router = Router();

router.get('/default', getDefault);
router.get('/by-phone/:phone', getByPhone);
router.get('/', validateQueryDto(GetCustomersFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateCustomerDto), create);
router.patch('/:id', validateDto(UpdateCustomerDto), update);
router.patch('/:id/status', validateDto(ToggleCustomerStatusDto), toggleStatus);
router.delete('/:id', remove);

export default router;
