import { Router } from 'express';
import areasRoutes from '@/routes/operation/areas.routes';
import tablesRoutes from '@/routes/operation/tables.routes';

/**
 * OPERATION module aggregator, mounted at `/operation` in
 * `routes/index.ts`. Núcleo operativo nuevo: áreas, mesas, órdenes,
 * cocina (KDS) y domicilios [RMS Módulos 9-14] — operation-module, phase
 * 6/9 of the rms_api plan, split into 5 PRs. This PR (1/5) covers areas
 * + tables only; `ordersRoutes`/`kitchenRoutes`/`deliveryRoutes` land in
 * later PRs and are NOT mounted yet.
 */
const router = Router();

router.use('/areas', areasRoutes);
router.use('/tables', tablesRoutes);

export default router;
