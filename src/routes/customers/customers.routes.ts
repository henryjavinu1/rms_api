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
import customerAddressesRoutes from '@/routes/customers/customerAddresses.routes';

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

/**
 * `customer_addresses` CRUD scopes every read/write by `p_id_customer`
 * (confirmed from `fn_get_customer_addresses`/`ps_create_customer_address`
 * in `04_customers.sql` lines 228-261), so it is mounted nested here —
 * same ownership-nesting criterion as PR-05's `/products/:idProduct/images`
 * and PR-11/12's `/suppliers/:idSupplier/contacts`. customers-module PR B
 * (last PR, closes the module).
 */
router.use('/:idCustomer/addresses', customerAddressesRoutes);

export default router;
