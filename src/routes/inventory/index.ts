import { Router } from 'express';
import branchRoutes from '@/routes/inventory/branch.routes';
import unitsRoutes from '@/routes/inventory/units.routes';

// This file aggregates every inventory-module sub-router. Mounted once as
// `/inventory` from `src/routes/index.ts`, behind the global `validarJwt`
// gate. Future PRs (categories, products, product-images, recipes,
// modifiers, warehouses/locations, stock/kardex, physical-take,
// suppliers-core, suppliers-contacts-banking, purchase-orders-receipts)
// each add one more `router.use(...)` line here — same aggregation pattern
// as `src/routes/config/index.ts`.
const router = Router();

router.use('/branch', branchRoutes);
router.use('/units', unitsRoutes);

export default router;
