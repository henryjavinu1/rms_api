import { Router } from 'express';
import invoicesRoutes from '@/routes/sales/invoices.routes';
import salesRoutes from '@/routes/sales/sales.routes';

/**
 * SALES module aggregator, mounted at `/sales` in `routes/index.ts`. Venta,
 * pagos y facturación [RMS Módulos 15, 16, 20; CU-05] — sales-module,
 * phase 8/9 of the rms_api plan, split into 2 PRs. PR 1/2 covered register
 * sale + queries (4 of 11 functions), mounted at `/`. PR 2/2 (this one,
 * FINAL PR of the module) adds invoice/fiscal-note void/create + their
 * queries (the remaining 5 routed functions), mounted at `/invoices`.
 *
 * `/invoices` MUST be registered before `/` — `sales.routes.ts` has a
 * catch-all `GET /:id`; mounting it first would make Express match
 * `GET /sales/invoices` as `sales.routes.ts`'s `GET /:id` with
 * `id = 'invoices'` before ever reaching `invoicesRoutes`. Same
 * literal-prefix-before-param ordering discipline used inside
 * `invoices.routes.ts` itself.
 */
const router = Router();

router.use('/invoices', invoicesRoutes);
router.use('/', salesRoutes);

export default router;
