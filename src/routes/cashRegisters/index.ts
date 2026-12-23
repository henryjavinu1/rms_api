import { Router } from 'express';
import cashClosuresRoutes from '@/routes/cashRegisters/cashClosures.routes';
import cashMovementsRoutes from '@/routes/cashRegisters/cashMovements.routes';
import cashRegistersRoutes from '@/routes/cashRegisters/cashRegisters.routes';
import expenseCategoriesRoutes from '@/routes/cashRegisters/expenseCategories.routes';
import sessionsRoutes from '@/routes/cashRegisters/sessions.routes';
import turnosRoutes from '@/routes/cashRegisters/turnos.routes';

/**
 * CASH_REGISTERS module aggregator, mounted at `/cash-registers` in
 * `routes/index.ts`. Caja/turno/sesiones/cierres/gastos/movimientos
 * [RMS Módulo 18, SmartPOS cash_registers] — cash-registers-module,
 * phase 7/9 of the rms_api plan, split into 3 PRs. PR 1/3 covered cash
 * register + turno (9 functions); PR 2/3 added sessions (9 functions);
 * this PR (3/3) adds closures + expense categories + movements (9
 * functions), closing out the module at 27/27 functions.
 */
const router = Router();

router.use('/', cashRegistersRoutes);
router.use('/turnos', turnosRoutes);
router.use('/sessions', sessionsRoutes);
router.use('/closures', cashClosuresRoutes);
router.use('/expense-categories', expenseCategoriesRoutes);
router.use('/movements', cashMovementsRoutes);

export default router;
