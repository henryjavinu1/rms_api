import { Router } from 'express';
import cashRegistersRoutes from '@/routes/cashRegisters/cashRegisters.routes';
import turnosRoutes from '@/routes/cashRegisters/turnos.routes';

/**
 * CASH_REGISTERS module aggregator, mounted at `/cash-registers` in
 * `routes/index.ts`. Caja/turno/sesiones/cierres/gastos/movimientos
 * [RMS Módulo 18, SmartPOS cash_registers] — cash-registers-module,
 * phase 7/9 of the rms_api plan, split into 3 PRs. This PR (1/3) covers
 * cash register + turno (9 functions); PR 2/3 will add sessions, PR 3/3
 * closures + expenses + movements.
 */
const router = Router();

router.use('/', cashRegistersRoutes);
router.use('/turnos', turnosRoutes);

export default router;
