import { Router } from 'express';
import customerTypesRoutes from '@/routes/customers/customerTypes.routes';
import customersRoutes from '@/routes/customers/customers.routes';

/**
 * CUSTOMERS module aggregator, mounted at `/customers` in
 * `routes/index.ts`. `customerTypesRoutes` is mounted under its own
 * named segment (`/types`, mirroring config module's
 * `/operation-settings`); `customersRoutes` is mounted at the module
 * root since customers is the primary resource (same "primary resource
 * at root, satellite lookups under their own segment" judgment as
 * products/categories in inventory-module).
 *
 * PR A covered both routers above (types + core). PR B (last PR, closes
 * the module) adds `customer_addresses`, nested under
 * `/:idCustomer/addresses` INSIDE `customersRoutes` itself
 * (customers.routes.ts), not mounted separately here.
 */
const router = Router();

router.use('/types', customerTypesRoutes);
router.use('/', customersRoutes);

export default router;
