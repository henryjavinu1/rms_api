import { Router } from 'express';
import areasRoutes from '@/routes/operation/areas.routes';
import ordersRoutes from '@/routes/operation/orders.routes';
import tablesRoutes from '@/routes/operation/tables.routes';

/**
 * OPERATION module aggregator, mounted at `/operation` in
 * `routes/index.ts`. Núcleo operativo nuevo: áreas, mesas, órdenes,
 * cocina (KDS) y domicilios [RMS Módulos 9-14] — operation-module, phase
 * 6/9 of the rms_api plan, split into 5 PRs. PR 1/5 covered areas +
 * tables; this PR (2/5) adds orders core. `kitchenRoutes`/
 * `deliveryRoutes` land in later PRs and are NOT mounted yet.
 */
const router = Router();

router.use('/areas', areasRoutes);
router.use('/tables', tablesRoutes);
router.use('/orders', ordersRoutes);

export default router;
