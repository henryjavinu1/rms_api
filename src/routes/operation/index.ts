import { Router } from 'express';
import areasRoutes from '@/routes/operation/areas.routes';
import deliveryRoutes from '@/routes/operation/delivery.routes';
import kitchenRoutes from '@/routes/operation/kitchen.routes';
import ordersRoutes from '@/routes/operation/orders.routes';
import tablesRoutes from '@/routes/operation/tables.routes';

/**
 * OPERATION module aggregator, mounted at `/operation` in
 * `routes/index.ts`. Núcleo operativo nuevo: áreas, mesas, órdenes,
 * cocina (KDS) y domicilios [RMS Módulos 9-14] — operation-module, phase
 * 6/9 of the rms_api plan, split into 5 PRs. PR 1/5 covered areas +
 * tables, PR 2/5 orders core, PR 3/5 order lifecycle actions, PR 4/5
 * kitchen (KDS); this PR (5/5, FINAL) adds delivery (domicilios) and
 * closes out the module — all 41 `operation.*` functions now routed.
 */
const router = Router();

router.use('/areas', areasRoutes);
router.use('/tables', tablesRoutes);
router.use('/orders', ordersRoutes);
router.use('/kitchen', kitchenRoutes);
router.use('/delivery', deliveryRoutes);

export default router;
