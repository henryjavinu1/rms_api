import { Router } from 'express';
import areasRoutes from '@/routes/operation/areas.routes';
import kitchenRoutes from '@/routes/operation/kitchen.routes';
import ordersRoutes from '@/routes/operation/orders.routes';
import tablesRoutes from '@/routes/operation/tables.routes';

/**
 * OPERATION module aggregator, mounted at `/operation` in
 * `routes/index.ts`. Núcleo operativo nuevo: áreas, mesas, órdenes,
 * cocina (KDS) y domicilios [RMS Módulos 9-14] — operation-module, phase
 * 6/9 of the rms_api plan, split into 5 PRs. PR 1/5 covered areas +
 * tables, PR 2/5 orders core, PR 3/5 order lifecycle actions; this PR
 * (4/5) adds kitchen (KDS). `deliveryRoutes` lands in the last PR and is
 * NOT mounted yet.
 */
const router = Router();

router.use('/areas', areasRoutes);
router.use('/tables', tablesRoutes);
router.use('/orders', ordersRoutes);
router.use('/kitchen', kitchenRoutes);

export default router;
