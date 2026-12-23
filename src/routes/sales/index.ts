import { Router } from 'express';
import salesRoutes from '@/routes/sales/sales.routes';

/**
 * SALES module aggregator, mounted at `/sales` in `routes/index.ts`. Venta,
 * pagos y facturación [RMS Módulos 15, 16, 20; CU-05] — sales-module,
 * phase 8/9 of the rms_api plan, split into 2 PRs. PR 1/2 (this one) covers
 * register sale + queries (4 of 11 functions). PR 2/2 will add invoice/
 * fiscal-note void/create + their queries (the remaining 7 functions),
 * mounted at `/invoices` once implemented.
 */
const router = Router();

router.use('/', salesRoutes);

export default router;
