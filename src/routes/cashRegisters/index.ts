import { Router } from 'express';
import cashRegistersRoutes from '@/routes/cashRegisters/cashRegisters.routes';
import sessionsRoutes from '@/routes/cashRegisters/sessions.routes';
import turnosRoutes from '@/routes/cashRegisters/turnos.routes';

/**
 * CASH_REGISTERS module aggregator, mounted at `/cash-registers` in
 * `routes/index.ts`. Caja/turno/sesiones/cierres/gastos/movimientos
 * [RMS Módulo 18, SmartPOS cash_registers] — cash-registers-module,
 * phase 7/9 of the rms_api plan, split into 3 PRs. PR 1/3 covered cash
 * register + turno (9 functions); this PR (2/3) adds sessions (9
 * functions); PR 3/3 will add closures + expenses + movements.
 */
const router = Router();

router.use('/', cashRegistersRoutes);
router.use('/turnos', turnosRoutes);
router.use('/sessions', sessionsRoutes);

export default router;
